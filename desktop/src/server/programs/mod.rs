//! The other programs for streaming (OBS, Streamer.bot...) that open with Wavyn, and how their window does.
//!
//! - `catalog`: the programs, and what each one accepts.
//! - `find`: which ones are in this computer, and which are running.
//! - `startup`: which ones Windows opens by itself.
//! - `window`: their window while they open.
//! - `icon`: their icon, for the page.

mod catalog;
mod find;
mod icon;
mod startup;
mod window;

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::time::Duration;

use anyhow::Context;
use serde::{Deserialize, Serialize};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::{
    SHOW_WINDOW_CMD, SW_SHOWMAXIMIZED, SW_SHOWMINNOACTIVE, SW_SHOWNORMAL,
};
use windows::core::{HSTRING, w};

use self::catalog::{CATALOG, Mode, Program};
use self::find::Place;
use super::settings;

/// The programs chosen, in JSON: their identifier and how they open.
const SETTING: &str = "application.programs";
/// Windows opens its own programs during this time, from the start of the session.
const STARTING: Duration = Duration::from_secs(180);
/// What the next one waits for each program to finish opening, at most.
const TURN: Duration = Duration::from_secs(10);

#[derive(Clone, Serialize, Deserialize)]
struct Choice {
    enabled: bool,
    mode: Mode,
    /// Where it was: Windows can forget the ones that aren't installed.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    file: Option<PathBuf>,
}

fn choices() -> BTreeMap<String, Choice> {
    settings::get(SETTING)
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

/// Where a program is now, or was when it was chosen.
fn place_of(found: Option<Place>, choice: Option<&Choice>) -> Option<Place> {
    found.or_else(|| {
        let file = choice?.file.clone()?;
        file.is_file().then_some(Place::File(file))
    })
}

#[derive(Serialize)]
pub struct Listed {
    id: &'static str,
    name: &'static str,
    /// Whether it opens with Wavyn.
    enabled: bool,
    mode: Mode,
    modes: Vec<Mode>,
    running: bool,
}

/// The programs in this computer. It reads the disk: not in a task of the runtime.
pub fn list() -> Vec<Listed> {
    let mut places = find::all();
    let choices = choices();
    let running = find::processes();
    CATALOG
        .iter()
        .filter_map(|program| {
            let choice = choices.get(program.id);
            place_of(places.remove(program.id), choice)?;
            let modes = program.modes();
            Some(Listed {
                id: program.id,
                name: program.name,
                enabled: choice.is_some_and(|choice| choice.enabled),
                mode: choice
                    .map(|choice| choice.mode)
                    .filter(|mode| modes.contains(mode))
                    .unwrap_or(Mode::Window),
                modes,
                running: running.iter().any(|process| program.is(process)),
            })
        })
        .collect()
}

/// Chooses whether a program opens with Wavyn, and how. It reads the disk: not in a task of the runtime.
pub fn choose(id: &str, enabled: bool, mode: Mode) -> anyhow::Result<()> {
    let program = catalog::find(id).with_context(|| id.to_string())?;
    anyhow::ensure!(program.modes().contains(&mode), "{id}: {mode:?}");
    let mut choices = choices();
    let file = match place_of(find::all().remove(program.id), choices.get(id)) {
        Some(Place::File(file)) => Some(file),
        _ => None,
    };
    choices.insert(
        id.to_string(),
        Choice {
            enabled,
            mode,
            file,
        },
    );
    settings::set(SETTING, &serde_json::to_string(&choices)?)?;
    Ok(())
}

/// The icon of a program, in PNG. It reads the disk: not in a task of the runtime.
pub fn icon(id: &str) -> anyhow::Result<Vec<u8>> {
    let program = catalog::find(id).with_context(|| id.to_string())?;
    let place = place_of(find::all().remove(program.id), choices().get(id));
    icon::png(&place.with_context(|| id.to_string())?, program.files[0])
}

fn is_open(program: &Program) -> bool {
    find::processes().iter().any(|process| program.is(process))
}

/// Whether the session has just started, and Windows is still opening its programs.
fn starting() -> bool {
    find::session_age().is_some_and(|age| age < STARTING)
}

/// Opens the chosen programs that aren't open yet. The others stay as they are.
pub async fn open_chosen() {
    let mut chosen = choices();
    chosen.retain(|_, choice| choice.enabled);
    if chosen.is_empty() {
        return;
    }
    let Ok((mut places, startup)) =
        tokio::task::spawn_blocking(|| (find::all(), startup::read())).await
    else {
        return;
    };
    let mut chosen: Vec<_> = chosen
        .into_iter()
        .filter_map(|(id, choice)| {
            let program = catalog::find(&id)?;
            Some((startup.opens(program), program, choice))
        })
        .collect();
    // The ones Windows opens by itself, at the end: they have to wait
    chosen.sort_by_key(|(by_windows, ..)| *by_windows);
    for (by_windows, program, choice) in chosen {
        // Opened by both, they would be twice
        while by_windows && !is_open(program) && starting() {
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
        // Now, not before the first one: the others take their time, and it may have been opened meanwhile
        if is_open(program) {
            tracing::info!("[Programs] {} ya está abierto.", program.name);
            continue;
        }
        let Some(place) = place_of(places.remove(program.id), Some(&choice)) else {
            tracing::warn!("[Programs] {} ya no está en este equipo.", program.name);
            continue;
        };
        tracing::info!("[Programs] Se abre {} ({:?}).", program.name, choice.mode);
        let mode = choice.mode;
        // It can wait for the user, if the program asks to be an administrator
        let opened = tokio::task::spawn_blocking(move || open(program, &place, mode)).await;
        match opened {
            // One after another: Wavyn can be opened in the middle of a stream
            Ok(Ok(())) => {
                let arranging = tokio::spawn(window::arrange(program, mode));
                let _ = tokio::time::timeout(TURN, arranging).await;
            }
            Ok(Err(e)) => tracing::error!("[Programs] {}: {e:#}", program.name),
            Err(e) => tracing::error!("[Programs] {}: {e}", program.name),
        }
    }
}

/// What has to be run, with its arguments.
fn command(program: &Program, place: &Place, mode: Mode) -> (String, String) {
    let tray = program
        .tray
        .filter(|_| mode == Mode::Tray)
        .unwrap_or_default();
    match place {
        Place::File(_) if program.steam.is_some() => (
            format!("steam://rungameid/{}", program.steam.unwrap_or_default()),
            String::new(),
        ),
        Place::File(file) => (file.to_string_lossy().into_owned(), tray.to_string()),
        Place::Updater(updater) => {
            let mut arguments = format!("--processStart {}", program.files[0]);
            if !tray.is_empty() {
                arguments += &format!(" --process-start-args {tray}");
            }
            (updater.to_string_lossy().into_owned(), arguments)
        }
        Place::Store(id) => ("explorer.exe".into(), format!(r"shell:AppsFolder\{id}")),
    }
}

fn open(program: &Program, place: &Place, mode: Mode) -> anyhow::Result<()> {
    let (file, arguments) = command(program, place, mode);
    // OBS only finds its files from its folder
    let folder = match place {
        Place::File(path) | Place::Updater(path) => path.parent().map(PathBuf::from),
        Place::Store(_) => None,
    }
    .unwrap_or_default();
    let show: SHOW_WINDOW_CMD = match mode {
        Mode::Window | Mode::Tray => SW_SHOWNORMAL,
        Mode::Maximized => SW_SHOWMAXIMIZED,
        Mode::Minimized => SW_SHOWMINNOACTIVE,
    };
    let result = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            &HSTRING::from(file),
            &HSTRING::from(arguments),
            &HSTRING::from(folder.as_path()),
            show,
        )
    };
    // Up to 32, it is an error
    anyhow::ensure!(
        result.0 as usize > 32,
        "ShellExecute: {}",
        result.0 as usize
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_one_opens_its_way() {
        let run = |id, place, mode| command(catalog::find(id).unwrap(), &place, mode);
        let file = || Place::File(r"E:\obs\obs64.exe".into());
        assert_eq!(run("obs", file(), Mode::Tray).1, "--minimize-to-tray");
        assert_eq!(run("obs", file(), Mode::Maximized).1, "");
        let discord = || Place::Updater(r"C:\Discord\Update.exe".into());
        assert_eq!(
            run("discord", discord(), Mode::Tray).1,
            "--processStart Discord.exe --process-start-args --start-minimized"
        );
        assert_eq!(
            run("discord", discord(), Mode::Window).1,
            "--processStart Discord.exe"
        );
        let steam = Place::File(r"D:\VTube Studio.exe".into());
        assert_eq!(
            run("vtube-studio", steam, Mode::Window).0,
            "steam://rungameid/1325860"
        );
    }
}
