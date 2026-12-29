//! Which programs of the catalog are in this computer: in the list of installed programs of Windows, in the shortcuts of
//! the start menu and the desktop, in the Microsoft Store, running right now, or among the ones Windows remembers having
//! run (the ones that aren't installed, as Streamer.bot: a folder anywhere).

use std::collections::HashMap;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::time::Duration;

use windows::Win32::Foundation::{CloseHandle, FILETIME};
use windows::Win32::System::Com::{
    CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, IPersistFile,
    STGM_READ,
};
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::SystemInformation::GetSystemTimeAsFileTime;
use windows::Win32::System::Threading::{
    GetProcessTimes, OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
    QueryFullProcessImageNameW,
};
use windows::Win32::UI::Shell::{IShellLinkW, ShellLink};
use windows::Win32::UI::WindowsAndMessaging::{GetShellWindow, GetWindowThreadProcessId};
use windows::core::{HSTRING, Interface, PWSTR};
use winreg::RegKey;
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

use super::catalog::{CATALOG, Program};

/// What opens a program.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Place {
    File(PathBuf),
    /// The `Update.exe` of its folder.
    Updater(PathBuf),
    /// Its identifier in the Microsoft Store.
    Store(String),
}

pub struct Process {
    pub id: u32,
    /// In lower case.
    pub name: String,
}

fn wide(units: &[u16]) -> String {
    let end = units.iter().position(|u| *u == 0).unwrap_or(units.len());
    String::from_utf16_lossy(&units[..end])
}

pub fn processes() -> Vec<Process> {
    let mut found = Vec::new();
    unsafe {
        let Ok(snapshot) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else {
            return found;
        };
        let mut entry = PROCESSENTRY32W {
            dwSize: size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };
        let mut next = Process32FirstW(snapshot, &mut entry);
        while next.is_ok() {
            found.push(Process {
                id: entry.th32ProcessID,
                name: wide(&entry.szExeFile).to_lowercase(),
            });
            next = Process32NextW(snapshot, &mut entry);
        }
        let _ = CloseHandle(snapshot);
    }
    found
}

impl Program {
    pub fn is(&self, process: &Process) -> bool {
        self.files
            .iter()
            .any(|file| file.eq_ignore_ascii_case(&process.name))
    }
}

/// The path of a process. None for the ones of an administrator.
fn process_path(id: u32) -> Option<PathBuf> {
    let mut path = [0u16; 1024];
    let mut length = path.len() as u32;
    unsafe {
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, id).ok()?;
        let result = QueryFullProcessImageNameW(
            process,
            PROCESS_NAME_WIN32,
            PWSTR(path.as_mut_ptr()),
            &mut length,
        );
        let _ = CloseHandle(process);
        result.ok()?;
    }
    Some(PathBuf::from(wide(&path[..length as usize])))
}

/// How long ago the desktop of this session started. Not the computer: with the fast startup of Windows, turning it off
/// doesn't reset that count.
pub fn session_age() -> Option<Duration> {
    let ticks =
        |time: FILETIME| u64::from(time.dwHighDateTime) << 32 | u64::from(time.dwLowDateTime);
    let mut started = FILETIME::default();
    let (mut exit, mut kernel, mut user) = Default::default();
    let now = unsafe {
        let mut id = 0;
        GetWindowThreadProcessId(GetShellWindow(), Some(&mut id));
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, id).ok()?;
        let result = GetProcessTimes(process, &mut started, &mut exit, &mut kernel, &mut user);
        let _ = CloseHandle(process);
        result.ok()?;
        GetSystemTimeAsFileTime()
    };
    // In units of 100 ns
    let age = ticks(now).saturating_sub(ticks(started));
    Some(Duration::from_micros(age / 10))
}

/// `"C:\Folder\app.exe",0`, as the registry has it.
fn clean(value: &str) -> &str {
    let value = value.trim();
    if let Some(quoted) = value.strip_prefix('"') {
        return quoted.split('"').next().unwrap_or_default();
    }
    match value.rsplit_once(',') {
        Some((path, index)) if index.trim().parse::<i32>().is_ok() => path,
        _ => value,
    }
}

/// The folders of the installed programs.
fn installed_folders() -> Vec<PathBuf> {
    const UNINSTALL: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall";
    const UNINSTALL_32: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";
    let mut folders = Vec::new();
    for (root, path) in [
        (HKEY_LOCAL_MACHINE, UNINSTALL),
        (HKEY_LOCAL_MACHINE, UNINSTALL_32),
        (HKEY_CURRENT_USER, UNINSTALL),
    ] {
        let Ok(list) = RegKey::predef(root).open_subkey(path) else {
            continue;
        };
        for key in list.enum_keys().flatten() {
            let Ok(key) = list.open_subkey(key) else {
                continue;
            };
            let value = |name| key.get_value::<String, _>(name).unwrap_or_default();
            for file in [value("DisplayIcon"), value("UninstallString")] {
                if let Some(folder) = Path::new(clean(&file)).parent() {
                    folders.push(folder.to_path_buf());
                }
            }
            let folder = PathBuf::from(clean(&value("InstallLocation")));
            // Where OBS has it
            folders.push(folder.join("bin").join("64bit"));
            folders.push(folder);
        }
    }
    folders.retain(|folder| folder.is_absolute());
    folders.sort();
    folders.dedup();
    folders
}

pub fn shortcuts(folder: &Path, depth: u8, found: &mut Vec<PathBuf>) {
    for entry in std::fs::read_dir(folder).into_iter().flatten().flatten() {
        let path = entry.path();
        if path.is_dir() {
            if depth > 0 {
                shortcuts(&path, depth - 1, found);
            }
        } else if path
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("lnk"))
        {
            found.push(path);
        }
    }
}

/// The files the shortcuts of the start menu and the desktop open.
fn shortcut_targets() -> Vec<PathBuf> {
    let folder = |variable: &str, rest: &str| {
        std::env::var_os(variable).map(|root| PathBuf::from(root).join(rest))
    };
    let mut links = Vec::new();
    for (folder, depth) in [
        (
            folder("APPDATA", r"Microsoft\Windows\Start Menu\Programs"),
            3,
        ),
        (
            folder("ProgramData", r"Microsoft\Windows\Start Menu\Programs"),
            3,
        ),
        (folder("USERPROFILE", "Desktop"), 0),
        (folder("PUBLIC", "Desktop"), 0),
    ] {
        if let Some(folder) = folder {
            shortcuts(&folder, depth, &mut links);
        }
    }
    links.iter().filter_map(|link| target(link).ok()).collect()
}

pub fn target(link: &Path) -> windows::core::Result<PathBuf> {
    let mut path = [0u16; 1024];
    unsafe {
        let shell: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        shell
            .cast::<IPersistFile>()?
            .Load(&HSTRING::from(link), STGM_READ)?;
        shell.GetPath(&mut path, std::ptr::null_mut(), 0)?;
    }
    Ok(PathBuf::from(wide(&path)))
}

/// The packages of the Microsoft Store of this user: Name_1.2.3.4_x64__publisher.
fn store_packages() -> Vec<String> {
    const PACKAGES: &str = r"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";
    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(PACKAGES)
        .map(|key| key.enum_keys().flatten().collect())
        .unwrap_or_default()
}

fn store_id(package: &str, app: &str) -> Option<String> {
    let name = package.split('_').next()?;
    let publisher = package.rsplit('_').next()?;
    Some(format!("{name}_{publisher}!{app}"))
}

/// The files of the catalog that are in these folders, by their name in lower case.
fn files_in(folders: &[PathBuf]) -> HashMap<String, PathBuf> {
    let wanted: Vec<String> = CATALOG
        .iter()
        .flat_map(|program| program.files)
        .map(|file| file.to_lowercase())
        .collect();
    let mut found = HashMap::new();
    for folder in folders {
        for entry in std::fs::read_dir(folder).into_iter().flatten().flatten() {
            let name: OsString = entry.file_name();
            let name = name.to_string_lossy().to_lowercase();
            if wanted.contains(&name) {
                found.entry(name).or_insert_with(|| entry.path());
            }
        }
    }
    found
}

/// The programs Windows remembers having run, wherever they are: the names it shows for them, and the ones its
/// compatibility assistant has seen.
fn remembered() -> Vec<PathBuf> {
    const NAMES: &str =
        r"Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache";
    const SEEN: &str = r"Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Compatibility Assistant\Store";
    [NAMES, SEEN]
        .into_iter()
        .filter_map(|key| RegKey::predef(HKEY_CURRENT_USER).open_subkey(key).ok())
        .flat_map(|key| {
            let values: Vec<_> = key.enum_values().flatten().collect();
            values
        })
        .filter_map(|(name, _)| remembered_path(&name))
        .collect()
}

/// `E:\Folder\app.exe.FriendlyAppName`, or without the ending. None for the ones that can't be opened from there: the
/// packages of the Microsoft Store, what was run inside a zip, and the network, that can take long to answer.
fn remembered_path(value: &str) -> Option<PathBuf> {
    let path = value
        .strip_suffix(".FriendlyAppName")
        .or_else(|| value.strip_suffix(".ApplicationCompany"))
        .unwrap_or(value);
    let lower = path.to_lowercase();
    let usable = lower.ends_with(".exe")
        && !lower.starts_with(r"\\")
        && !lower.contains(r"\windowsapps\")
        && !lower.contains(r"\appdata\local\temp\");
    usable.then(|| PathBuf::from(path))
}

/// The one of a program among the remembered. If there are several copies, the newest.
fn remembered_file(program: &Program, remembered: &[PathBuf]) -> Option<PathBuf> {
    remembered
        .iter()
        .filter(|path| {
            path.file_name().is_some_and(|name| {
                program
                    .files
                    .iter()
                    .any(|file| name.eq_ignore_ascii_case(file))
            })
        })
        .filter(|path| path.is_file())
        .max_by_key(|path| path.metadata().and_then(|data| data.modified()).ok())
        .cloned()
}

/// The executable of a program with an updater: in a folder for each version, `app-1.2.3`.
pub fn newest(folder: &Path, file: &str) -> Option<PathBuf> {
    std::fs::read_dir(folder)
        .ok()?
        .flatten()
        .filter(|entry| entry.file_name().to_string_lossy().starts_with("app-"))
        .map(|entry| entry.path().join(file))
        .filter(|path| path.is_file())
        .max_by_key(|path| path.metadata().and_then(|data| data.modified()).ok())
}

/// The programs in this computer. It reads the disk: not in a task of the runtime.
pub fn all() -> HashMap<&'static str, Place> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }
    let mut files = files_in(&installed_folders());
    for path in shortcut_targets() {
        let Some(name) = path.file_name() else {
            continue;
        };
        let name = name.to_string_lossy().to_lowercase();
        if path.is_file() {
            files.entry(name).or_insert(path);
        }
    }
    let packages = store_packages();
    let remembered = remembered();
    let running = processes();
    let local = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);

    let place = |program: &Program| {
        if let (Some(folder), Some(local)) = (program.updater, &local) {
            // When uninstalled, the updater stays there without any version
            let folder = local.join(folder);
            newest(&folder, program.files[0])?;
            let updater = folder.join("Update.exe");
            return updater.is_file().then_some(Place::Updater(updater));
        }
        let file = program
            .files
            .iter()
            .find_map(|file| files.get(&file.to_lowercase()));
        if let Some(file) = file {
            return Some(Place::File(file.clone()));
        }
        if let Some((start, app)) = program.store
            && let Some(package) = packages.iter().find(|package| package.starts_with(start))
        {
            return store_id(package, app).map(Place::Store);
        }
        running
            .iter()
            .filter(|process| program.is(process))
            .find_map(|process| process_path(process.id))
            .or_else(|| remembered_file(program, &remembered))
            .map(Place::File)
    };
    CATALOG
        .iter()
        .filter_map(|program| Some((program.id, place(program)?)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_paths_of_the_registry_are_cleaned() {
        assert_eq!(
            clean(r#""E:\Macro Deck\MacroDeck.exe""#),
            r"E:\Macro Deck\MacroDeck.exe"
        );
        assert_eq!(clean(r"E:\obs\obs64.exe,0"), r"E:\obs\obs64.exe");
        assert_eq!(clean(r#""C:\a, b\x.exe",-101"#), r"C:\a, b\x.exe");
        assert_eq!(clean(r"C:\a, b"), r"C:\a, b");
    }

    #[test]
    fn the_identifier_of_the_store() {
        assert_eq!(
            store_id("Elgato.WaveLink_3.5.0.5259_x64__g54w8ztgkx496", "App").as_deref(),
            Some("Elgato.WaveLink_g54w8ztgkx496!App")
        );
    }

    #[test]
    fn the_ones_windows_remembers() {
        let bot = PathBuf::from(r"E:\Streamer.bot\Streamer.bot.exe");
        for value in [
            r"E:\Streamer.bot\Streamer.bot.exe",
            r"E:\Streamer.bot\Streamer.bot.exe.FriendlyAppName",
            r"E:\Streamer.bot\Streamer.bot.exe.ApplicationCompany",
        ] {
            assert_eq!(remembered_path(value).as_ref(), Some(&bot));
        }
        for value in [
            "LangID",
            r"\\nas\Streamer.bot.exe",
            r"C:\Program Files\WindowsApps\SpotifyAB\Spotify.exe",
            r"C:\Users\a\AppData\Local\Temp\Temp1_bot.zip\Streamer.bot.exe",
        ] {
            assert_eq!(remembered_path(value), None, "{value}");
        }
    }

    #[test]
    fn the_newest_copy_that_exists() {
        let root = std::env::temp_dir().join(format!("wavyn-remembered-{}", std::process::id()));
        let copy = |folder: &str| root.join(folder).join("streamer.bot.EXE");
        let now = std::time::SystemTime::now();
        for (folder, age) in [("old", 100), ("new", 1)] {
            std::fs::create_dir_all(root.join(folder)).unwrap();
            let file = std::fs::File::create(copy(folder)).unwrap();
            file.set_modified(now - Duration::from_secs(age)).unwrap();
        }
        let program = super::super::catalog::find("streamerbot").unwrap();
        let list = [
            copy("new"),
            copy("old"),
            copy("deleted"),
            root.join("x.exe"),
        ];
        let found = remembered_file(program, &list);
        std::fs::remove_dir_all(&root).unwrap();
        assert_eq!(found, Some(copy("new")));
    }

    #[test]
    #[ignore = "muestra los de este equipo"]
    fn the_ones_here() {
        let started = std::time::Instant::now();
        let mut found: Vec<_> = all().into_iter().collect();
        found.sort_by_key(|(id, _)| *id);
        println!("{found:#?}\n{:?}", started.elapsed());
        println!("Sesión iniciada hace {:?}", session_age());
    }
}
