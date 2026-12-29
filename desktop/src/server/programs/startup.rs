//! Which programs Windows opens by itself when the session starts: it can take minutes to get to them, and opening them
//! before would leave them open twice.

use std::path::{Path, PathBuf};

use winreg::RegKey;
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, RegType};

use super::catalog::Program;
use super::find;

/// What Windows opens: commands, files and packages of the Microsoft Store, in lower case.
pub struct Startup {
    commands: Vec<String>,
    packages: Vec<String>,
}

impl Startup {
    pub fn opens(&self, program: &Program) -> bool {
        let command = program.files.iter().any(|file| {
            let file = file.to_lowercase();
            self.commands.iter().any(|command| runs(command, &file))
        });
        let package = program.store.is_some_and(|(start, _)| {
            let start = start.to_lowercase();
            self.packages
                .iter()
                .any(|package| package.starts_with(&start))
        });
        command || package
    }
}

/// Whether a command names this file, and not another one that ends the same.
fn runs(command: &str, file: &str) -> bool {
    command.match_indices(file).any(|(at, _)| {
        let before = command[..at].chars().next_back();
        before.is_none_or(|c| matches!(c, '\\' | '/' | '"' | ' '))
    })
}

/// Whether it is still on in the Task Manager, that writes there the ones turned off: with an odd first byte.
fn approved(root: &RegKey, list: &str, name: &str) -> bool {
    const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved";
    root.open_subkey(format!(r"{APPROVED}\{list}"))
        .and_then(|key| key.get_raw_value(name))
        .map_or(true, |value| {
            value.bytes.first().is_none_or(|byte| byte % 2 == 0)
        })
}

fn registry_commands() -> Vec<String> {
    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const RUN_32: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run";
    let mut commands = Vec::new();
    for (root, path, list) in [
        (HKEY_CURRENT_USER, RUN, "Run"),
        (HKEY_LOCAL_MACHINE, RUN, "Run"),
        (HKEY_LOCAL_MACHINE, RUN_32, "Run32"),
    ] {
        let root = RegKey::predef(root);
        let Ok(key) = root.open_subkey(path) else {
            continue;
        };
        for (name, value) in key.enum_values().flatten() {
            if matches!(value.vtype, RegType::REG_SZ | RegType::REG_EXPAND_SZ)
                && approved(&root, list, &name)
            {
                commands.extend(key.get_value::<String, _>(&name));
            }
        }
    }
    commands
}

/// The files of the shortcuts in the startup folders.
fn folder_commands() -> Vec<String> {
    const FOLDER: &str = r"Microsoft\Windows\Start Menu\Programs\Startup";
    let mut commands = Vec::new();
    for (variable, root) in [
        ("APPDATA", HKEY_CURRENT_USER),
        ("ProgramData", HKEY_LOCAL_MACHINE),
    ] {
        let Some(folder) = std::env::var_os(variable) else {
            continue;
        };
        let mut links: Vec<PathBuf> = Vec::new();
        find::shortcuts(&Path::new(&folder).join(FOLDER), 0, &mut links);
        let root = RegKey::predef(root);
        links.retain(|link| {
            link.file_name()
                .is_some_and(|name| approved(&root, "StartupFolder", &name.to_string_lossy()))
        });
        commands.extend(
            links
                .iter()
                .filter_map(|link| find::target(link).ok())
                .map(|file| file.to_string_lossy().into_owned()),
        );
    }
    commands
}

/// The packages with a startup task that is on: by the user (2) or by the company (4).
fn packages() -> Vec<String> {
    const DATA: &str = r"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\SystemAppData";
    let Ok(data) = RegKey::predef(HKEY_CURRENT_USER).open_subkey(DATA) else {
        return Vec::new();
    };
    data.enum_keys()
        .flatten()
        .filter(|package| {
            data.open_subkey(package).is_ok_and(|key| {
                key.enum_keys()
                    .flatten()
                    .filter_map(|task| key.open_subkey(task).ok())
                    .filter_map(|task| task.get_value::<u32, _>("State").ok())
                    .any(|state| matches!(state, 2 | 4))
            })
        })
        .collect()
}

/// It reads the registry and the disk: not in a task of the runtime, and after `find::all`, that prepares COM.
pub fn read() -> Startup {
    let lower = |list: Vec<String>| list.iter().map(|text| text.to_lowercase()).collect();
    let mut commands = registry_commands();
    commands.extend(folder_commands());
    Startup {
        commands: lower(commands),
        packages: lower(packages()),
    }
}

#[cfg(test)]
mod tests {
    use super::super::catalog::{self, CATALOG};
    use super::*;

    #[test]
    fn what_windows_opens() {
        let startup = Startup {
            commands: vec![
                r#""c:\discord\update.exe" --processstart discord.exe"#.into(),
                r"e:\bots\not-streamer.bot.exe".into(),
            ],
            packages: vec!["elgato.wavelink_g54w8ztgkx496".into()],
        };
        let opens = |id| startup.opens(catalog::find(id).unwrap());
        assert!(opens("discord"));
        assert!(opens("wave-link"));
        assert!(!opens("streamerbot"));
        assert!(!opens("spotify"));
    }

    #[test]
    #[ignore = "muestra los de este equipo"]
    fn the_ones_here() {
        find::all();
        let startup = read();
        for program in CATALOG.iter().filter(|program| startup.opens(program)) {
            println!("Windows abre {}", program.name);
        }
    }
}
