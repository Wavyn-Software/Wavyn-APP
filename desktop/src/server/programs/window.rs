//! The window of a program that is starting: maximized, minimized or neither, as chosen. Most of them ignore what Windows
//! asks when opening them, and go back to how they were closed.

use std::collections::HashMap;
use std::time::{Duration, Instant};

use windows::Win32::Foundation::{HWND, LPARAM};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GW_OWNER, GWL_STYLE, GetWindow, GetWindowLongW, GetWindowThreadProcessId,
    IsIconic, IsWindowVisible, IsZoomed, SW_MAXIMIZE, SW_RESTORE, SW_SHOWMINNOACTIVE,
    ShowWindowAsync, WS_MINIMIZEBOX,
};
use windows::core::BOOL;

use super::catalog::{Mode, Program};
use super::find::processes;

/// Some take their time: they update before opening.
const LIMIT: Duration = Duration::from_secs(90);
/// While it finishes opening, a program can put its window as it was.
const SETTLE: Duration = Duration::from_secs(6);

/// The windows of some processes. Without the ones of loading, that have no button to minimize them.
fn windows_of(ids: &[u32]) -> Vec<isize> {
    unsafe extern "system" fn add(window: HWND, list: LPARAM) -> BOOL {
        let list = unsafe { &mut *(list.0 as *mut Vec<isize>) };
        list.push(window.0 as isize);
        true.into()
    }
    let mut all: Vec<isize> = Vec::new();
    unsafe {
        let _ = EnumWindows(Some(add), LPARAM(&raw mut all as isize));
    }
    all.retain(|window| {
        let window = HWND(*window as *mut _);
        let mut id = 0;
        unsafe {
            GetWindowThreadProcessId(window, Some(&mut id));
            ids.contains(&id)
                && IsWindowVisible(window).as_bool()
                && GetWindow(window, GW_OWNER).map_or(true, |owner| owner.is_invalid())
                && GetWindowLongW(window, GWL_STYLE) as u32 & WS_MINIMIZEBOX.0 != 0
        }
    });
    all
}

/// Puts a window as chosen. Without giving it the keyboard: it may be in use by then.
fn put(window: isize, mode: Mode) {
    let window = HWND(window as *mut _);
    unsafe {
        let (minimized, maximized) = (IsIconic(window).as_bool(), IsZoomed(window).as_bool());
        let command = match mode {
            Mode::Maximized if !maximized => SW_MAXIMIZE,
            Mode::Minimized if !minimized => SW_SHOWMINNOACTIVE,
            Mode::Window if minimized || maximized => SW_RESTORE,
            _ => return,
        };
        let _ = ShowWindowAsync(window, command);
    }
}

/// Waits for the window of a program that was just opened. Each one is only touched while it opens: later, it is of the
/// user.
pub async fn arrange(program: &'static Program, mode: Mode) {
    // It shows no window: only a moment, for the next program
    if mode == Mode::Tray {
        tokio::time::sleep(Duration::from_secs(4)).await;
        return;
    }
    let started = Instant::now();
    let mut seen: HashMap<isize, Instant> = HashMap::new();
    while started.elapsed() < LIMIT {
        tokio::time::sleep(Duration::from_millis(400)).await;
        let ids: Vec<u32> = processes()
            .iter()
            .filter(|process| program.is(process))
            .map(|process| process.id)
            .collect();
        for window in windows_of(&ids) {
            let first = *seen.entry(window).or_insert_with(Instant::now);
            if first.elapsed() < SETTLE {
                put(window, mode);
            }
        }
        if !seen.is_empty() && seen.values().all(|first| first.elapsed() >= SETTLE) {
            return;
        }
    }
    tracing::info!("[Programs] {} no ha mostrado su ventana.", program.name);
}

#[cfg(test)]
mod tests {
    use super::super::catalog::CATALOG;
    use super::*;

    /// With a program of Windows, that opens as any other.
    #[tokio::test]
    #[ignore = "abre ventanas"]
    async fn the_window_ends_as_chosen() {
        let program: &'static Program = Box::leak(Box::new(Program {
            files: &["msinfo32.exe"],
            store: None,
            updater: None,
            steam: None,
            tray: None,
            ..CATALOG[0]
        }));
        for (mode, wanted) in [
            (Mode::Minimized, (true, false)),
            (Mode::Maximized, (false, true)),
            (Mode::Window, (false, false)),
        ] {
            let mut child = std::process::Command::new(r"C:\Windows\System32\msinfo32.exe")
                .spawn()
                .unwrap();
            arrange(program, mode).await;
            // While it loads and doesn't answer, Windows shows another one in its place
            let window = loop {
                match windows_of(&[child.id()]).first() {
                    Some(window) => break HWND(*window as *mut _),
                    None => std::thread::sleep(Duration::from_millis(200)),
                }
            };
            let found = unsafe { (IsIconic(window).as_bool(), IsZoomed(window).as_bool()) };
            child.kill().unwrap();
            child.wait().unwrap();
            assert_eq!(found, wanted, "{mode:?}");
        }
    }
}
