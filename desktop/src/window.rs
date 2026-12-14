//! The window of the app: the page (http://localhost:5180) in a WebView2 of its own instead of the browser. It lives on
//! the thread of the tray (the event loop). Closing it only closes the window: the app goes on in the tray. The links
//! that ask for another window (target="_blank", window.open) and the other protocols (mailto:...) open in the browser
//! of the system, as /api/open-url; the rest (also the sign-in redirects) stay in the window.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tao::dpi::{PhysicalPosition, PhysicalSize};
use tao::event::WindowEvent;
use tao::event_loop::EventLoopWindowTarget;
use tao::platform::windows::IconExtWindows;
use tao::window::{Icon, Window, WindowBuilder, WindowId};
use wry::{NewWindowResponse, WebContext, WebView, WebViewBuilder};

use crate::winsys;

/// The icon of the exe (build.rs, winresource): resource 1.
const ICON_RESOURCE: u16 = 1;
const DEFAULT_SIZE: PhysicalSize<u32> = PhysicalSize::new(1440, 900);
const MIN_SIZE: PhysicalSize<u32> = PhysicalSize::new(800, 560);

/// Where and how big the window was when it was closed, to open it the same way.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
struct Placement {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}

struct Open {
    window: Window,
    webview: WebView,
}

pub struct AppWindow {
    title: String,
    home: String,
    placement_file: PathBuf,
    context: WebContext,
    open: Option<Open>,
}

pub fn icon() -> Option<Icon> {
    Icon::from_resource(ICON_RESOURCE, None).ok()
}

/// Whether a page may load in the window: the web (http, https) and what the pages make themselves (blob:, data:...).
fn stays_in_window(url: &str) -> bool {
    let scheme = url.split_once(':').map(|(s, _)| s.to_ascii_lowercase());
    matches!(
        scheme.as_deref(),
        Some("http" | "https" | "about" | "blob" | "data")
    )
}

/// What the page opens out of the window goes to the browser (or the app of its protocol).
fn open_outside(url: &str) {
    if url.is_empty() || url == "about:blank" {
        return;
    }
    if let Err(e) = winsys::open_url(url) {
        tracing::warn!("{e}");
    }
}

/// A webview with the links out of the window sent to the browser.
pub fn webview_builder<'a>(context: &'a mut WebContext, url: &str) -> WebViewBuilder<'a> {
    WebViewBuilder::new_with_web_context(context)
        .with_url(url)
        .with_new_window_req_handler(|url, _| {
            open_outside(&url);
            NewWindowResponse::Deny
        })
        .with_navigation_handler(|url| {
            if stays_in_window(&url) {
                return true;
            }
            open_outside(&url);
            false
        })
}

/// The data of the webview (cookies, localStorage), kept between windows and versions.
pub fn web_context(user_data: &Path) -> WebContext {
    WebContext::new(Some(user_data.join("WebView2")))
}

impl AppWindow {
    pub fn new(title: &str, home: &str, user_data: &Path) -> Self {
        Self {
            title: title.to_string(),
            home: home.to_string(),
            placement_file: user_data.join("window.json"),
            context: web_context(user_data),
            open: None,
        }
    }

    /// Shows the window (creating it, on the main page, if it is closed). With a URL it also goes there.
    pub fn show<T>(&mut self, target: &EventLoopWindowTarget<T>, url: Option<&str>) {
        if let Some(open) = &self.open {
            if let Some(url) = url
                && let Err(e) = open.webview.load_url(url)
            {
                tracing::warn!("No se pudo abrir {url} en la ventana: {e}");
            }
            if open.window.is_minimized() {
                open.window.set_minimized(false);
            }
            open.window.set_visible(true);
            open.window.set_focus();
            let _ = open.webview.focus();
            return;
        }
        let url = url.unwrap_or(&self.home).to_string();
        match self.create(target, &url) {
            Ok(open) => self.open = Some(open),
            Err(e) => {
                tracing::error!("No se pudo abrir la ventana: {e}");
                // Without WebView2 (or if it fails) the page is still there, in the browser
                winsys::open_in_browser(&url);
            }
        }
    }

    fn create<T>(&mut self, target: &EventLoopWindowTarget<T>, url: &str) -> anyhow::Result<Open> {
        let placement = self.read_placement(target);
        let mut builder = WindowBuilder::new()
            .with_title(&self.title)
            .with_window_icon(icon())
            .with_min_inner_size(MIN_SIZE)
            .with_inner_size(placement.map_or(DEFAULT_SIZE, |p| {
                PhysicalSize::new(p.width.max(MIN_SIZE.width), p.height.max(MIN_SIZE.height))
            }))
            .with_maximized(placement.is_some_and(|p| p.maximized))
            .with_visible(false);
        if let Some(p) = placement {
            builder = builder.with_position(PhysicalPosition::new(p.x, p.y));
        }
        let window = builder.build(target)?;
        if placement.is_none() {
            center(&window);
        }
        let webview = webview_builder(&mut self.context, url).build(&window)?;
        window.set_visible(true);
        window.set_focus();
        let _ = webview.focus();
        tracing::info!("Ventana abierta.");
        Ok(Open { window, webview })
    }

    /// Closing the window: its place is kept and the webview is freed (the app goes on in the tray).
    pub fn on_event(&mut self, id: WindowId, event: &WindowEvent) {
        if matches!(event, WindowEvent::CloseRequested)
            && self.open.as_ref().is_some_and(|o| o.window.id() == id)
        {
            self.close();
        }
    }

    pub fn close(&mut self) {
        if let Some(open) = self.open.take() {
            self.save_placement(&open.window);
            drop(open);
            tracing::info!("Ventana cerrada. La aplicación sigue en la bandeja.");
        }
    }

    fn read_placement<T>(&self, target: &EventLoopWindowTarget<T>) -> Option<Placement> {
        let text = std::fs::read_to_string(&self.placement_file).ok()?;
        let placement: Placement = serde_json::from_str(&text).ok()?;
        // Only if a screen still shows its top left corner (a screen disconnected since)
        let (x, y) = (placement.x + 40, placement.y + 40);
        target
            .available_monitors()
            .any(|m| {
                let (p, s) = (m.position(), m.size());
                x >= p.x && y >= p.y && x < p.x + s.width as i32 && y < p.y + s.height as i32
            })
            .then_some(placement)
    }

    fn save_placement(&self, window: &Window) {
        let maximized = window.is_maximized();
        // Minimized or maximized, the size and position are the ones it had before: the restored ones aren't known, so
        // the last ones saved are kept
        let previous = std::fs::read_to_string(&self.placement_file)
            .ok()
            .and_then(|text| serde_json::from_str::<Placement>(&text).ok());
        let placement = match (window.is_minimized() || maximized, previous) {
            (true, Some(previous)) => Placement {
                maximized,
                ..previous
            },
            (true, None) if !maximized => return,
            _ => {
                let Ok(position) = window.outer_position() else {
                    return;
                };
                let size = window.inner_size();
                Placement {
                    x: position.x,
                    y: position.y,
                    width: size.width,
                    height: size.height,
                    maximized,
                }
            }
        };
        if let Ok(text) = serde_json::to_string(&placement)
            && let Err(e) = std::fs::write(&self.placement_file, text)
        {
            tracing::warn!("No se pudo guardar la posición de la ventana: {e}");
        }
    }
}

/// In the middle of its screen, no bigger than it.
pub fn center(window: &Window) {
    let Some(monitor) = window.current_monitor() else {
        return;
    };
    let (area, at) = (monitor.size(), monitor.position());
    let mut size = window.outer_size();
    if size.width > area.width || size.height > area.height {
        window.set_inner_size(PhysicalSize::new(
            (area.width * 9 / 10).max(MIN_SIZE.width),
            (area.height * 9 / 10).max(MIN_SIZE.height),
        ));
        size = window.outer_size();
    }
    window.set_outer_position(PhysicalPosition::new(
        at.x + (area.width.saturating_sub(size.width) / 2) as i32,
        at.y + (area.height.saturating_sub(size.height) / 2) as i32,
    ));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_web_stays_in_the_window() {
        assert!(stays_in_window("http://localhost:5180/update"));
        assert!(stays_in_window("https://id.twitch.tv/oauth2/authorize"));
        assert!(stays_in_window("about:blank"));
        assert!(stays_in_window("blob:http://localhost:5180/1"));
        assert!(!stays_in_window("mailto:a@b.c"));
        assert!(!stays_in_window("discord://invite"));
        assert!(!stays_in_window("ms-settings:"));
    }
}
