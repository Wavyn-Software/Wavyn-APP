//! The installation of an update, as in pedidos-windows. The app closes so the installer can replace it, but how it goes
//! is still seen: a copy of the exe (`--update`, in the download folder) takes the port of the page while the installer
//! runs, serves a static page (install.html) with the log the installer writes and shows it in a window of its own (the
//! one of the app closed with it). Reloading it shows the log again, from the files. When it finishes it opens the
//! installed app, which opens its window on the same page and log (/install) and serves them until the next one.

use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::http::{StatusCode, header};
use axum::response::{Html, IntoResponse, Response};
use axum::routing::{any, get};
use serde::{Deserialize, Serialize};
use serde_json::json;

use tao::dpi::PhysicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy, EventLoopWindowTarget};
use tao::window::{Window, WindowBuilder};

use crate::{window, winsys};

/// The page of the installation: plain HTML, it needs nothing of the app (which is being replaced).
const INSTALL_PAGE: &str = include_str!("install.html");
/// The name of the copy of the exe that installs: the installer only closes `Wavyn - APP.exe`.
const UPDATER_NAME: &str = "wavyn-updater.exe";
/// Where the installer of installer/wavyn.nsi is (HKCU).
const INSTALL_REGISTRY_KEY: &str = r"Software\04057cfd-891f-536d-ac00-0a0ebd4127f7";

#[derive(Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum InstallStatus {
    Installing,
    Done,
    Error,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct InstallState {
    pub status: InstallStatus,
    pub from_version: String,
    pub version: Option<String>,
    pub started_at: u128,
    pub finished_at: Option<u128>,
    pub error: Option<String>,
}

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

/// %TEMP%\Wavyn-APP-update: the downloaded installer (server/update.rs), the updater, its state and the log.
pub fn directory() -> PathBuf {
    std::env::temp_dir().join("Wavyn-APP-update")
}

fn state_path(directory: &Path) -> PathBuf {
    directory.join("install-state.json")
}

fn log_path(directory: &Path) -> PathBuf {
    directory.join("install.log")
}

fn read_state(directory: &Path) -> Option<InstallState> {
    std::fs::read_to_string(state_path(directory))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
}

fn write_state(directory: &Path, state: &InstallState) {
    if let Ok(text) = serde_json::to_string(state) {
        let _ = std::fs::write(state_path(directory), text);
    }
}

/// The lines the installer wrote (UTF-16 LE, see Log in installer/wavyn.nsi).
fn read_log(directory: &Path) -> Vec<String> {
    let Ok(bytes) = std::fs::read(log_path(directory)) else {
        return Vec::new();
    };
    decode_log(&bytes)
}

fn decode_log(bytes: &[u8]) -> Vec<String> {
    let bytes = bytes.strip_prefix(&[0xff, 0xfe]).unwrap_or(bytes);
    let units: Vec<u16> = bytes
        .as_chunks::<2>()
        .0
        .iter()
        .map(|c| u16::from_le_bytes(*c))
        .collect();
    String::from_utf16_lossy(&units)
        .lines()
        .map(str::trim_end)
        .filter(|l| !l.is_empty())
        .map(String::from)
        .collect()
}

/// GET /api/update/install-log: the last installation and its log, for install.html (also in the app).
pub async fn install_log() -> Response {
    let directory = directory();
    let Some(state) = read_state(&directory) else {
        return (
            StatusCode::NOT_FOUND,
            axum::Json(json!({ "error": "No hay ninguna instalación." })),
        )
            .into_response();
    };
    (
        [(header::CACHE_CONTROL, "no-store")],
        axum::Json(json!({ "state": state, "log": read_log(&directory) })),
    )
        .into_response()
}

/// GET /install: the page of the last installation, also from the app.
pub async fn install_page() -> Response {
    ([(header::CACHE_CONTROL, "no-store")], Html(INSTALL_PAGE)).into_response()
}

/// The routes of the installation in the app: the page and its log.
pub fn routes<S: Clone + Send + Sync + 'static>() -> Router<S> {
    Router::new()
        .route("/install", get(install_page))
        .route("/api/update/install-log", get(install_log))
}

/// Starts the installation from the app: the copy of the exe that waits for the port, runs the installer and opens the
/// installed app. The caller closes the app right after.
pub fn start(installer: &Path, from_version: &str, version: Option<&str>) -> anyhow::Result<()> {
    let directory = directory();
    let updater = directory.join(UPDATER_NAME);
    std::fs::copy(std::env::current_exe()?, &updater)?;
    let _ = std::fs::remove_file(log_path(&directory));
    write_state(
        &directory,
        &InstallState {
            status: InstallStatus::Installing,
            from_version: from_version.to_string(),
            version: version.map(String::from),
            started_at: now_ms(),
            finished_at: None,
            error: None,
        },
    );
    let app = std::env::current_exe()?.display().to_string();
    let installer = installer.display().to_string();
    winsys::spawn_detached(&updater, &["--update", &installer, "--app", &app])?;
    Ok(())
}

fn router() -> Router {
    Router::new()
        .route("/api/update/install-log", get(install_log))
        .route(
            "/api/{*rest}",
            any(|| async {
                (
                    StatusCode::SERVICE_UNAVAILABLE,
                    axum::Json(json!({ "error": "Se está instalando una actualización.", "installing": true })),
                )
            }),
        )
        .fallback(install_page)
}

/// The port of the page, on IPv4 and IPv6 (localhost can be either), once the app has freed it.
async fn bind() -> Vec<tokio::net::TcpListener> {
    for _ in 0..60 {
        if let Ok(ipv4) = tokio::net::TcpListener::bind(("127.0.0.1", crate::app::PORT)).await {
            let mut listeners = vec![ipv4];
            if let Ok(ipv6) = tokio::net::TcpListener::bind(("::1", crate::app::PORT)).await {
                listeners.push(ipv6);
            }
            return listeners;
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }
    Vec::new()
}

/// What the installation tells the window of the updater.
#[derive(Debug)]
enum Progress {
    /// The page of the installation is served: the window shows it.
    Serving,
    /// The installed app is open (or it failed): the updater closes.
    Finished,
}

/// `--update <installer> --app <exe>`: the copy of the exe that installs the update (see start). The window of the app
/// closed with it, so this one shows the page of the installation meanwhile.
pub fn run(argv: &[String], user_data: &Path) -> anyhow::Result<()> {
    let value = |name: &str| {
        argv.iter()
            .position(|a| a == name)
            .and_then(|i| argv.get(i + 1))
            .cloned()
    };
    let installer =
        PathBuf::from(value("--update").ok_or_else(|| anyhow::anyhow!("Falta el instalador."))?);
    let app_exe = value("--app").map(PathBuf::from);

    let event_loop = EventLoopBuilder::<Progress>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    std::thread::spawn(move || {
        if let Err(e) = install(&installer, app_exe, &proxy) {
            tracing::error!("Error instalando la actualización: {e}");
        }
        let _ = proxy.send_event(Progress::Finished);
    });

    let mut context = window::web_context(user_data);
    let mut open: Option<(Window, wry::WebView)> = None;
    event_loop.run(move |event, target, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(Progress::Serving) if open.is_none() => {
                match progress_window(target, &mut context) {
                    Ok(window) => open = Some(window),
                    Err(e) => tracing::warn!("No se pudo abrir la ventana de la instalación: {e}"),
                }
            }
            Event::UserEvent(Progress::Finished) => {
                open.take();
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                open.take();
            }
            _ => {}
        }
    })
}

fn progress_window(
    target: &EventLoopWindowTarget<Progress>,
    context: &mut wry::WebContext,
) -> anyhow::Result<(Window, wry::WebView)> {
    let window = WindowBuilder::new()
        .with_title(format!("Actualizando {}", winsys::APP_NAME))
        .with_window_icon(window::icon())
        .with_inner_size(PhysicalSize::new(820, 680))
        .with_visible(false)
        .build(target)?;
    window::center(&window);
    let url = format!("http://localhost:{}/install", crate::app::PORT);
    let webview = window::webview_builder(context, &url).build(&window)?;
    window.set_visible(true);
    window.set_focus();
    Ok((window, webview))
}

/// Serves the page of the installation, runs the installer and opens the installed app.
fn install(
    installer: &Path,
    app_exe: Option<PathBuf>,
    proxy: &EventLoopProxy<Progress>,
) -> anyhow::Result<()> {
    let directory = directory();
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()?;
    runtime.block_on(async {
        // The app frees the port when it closes, a moment after starting this
        let listeners = bind().await;
        if listeners.is_empty() {
            tracing::warn!(
                "El puerto {} sigue ocupado: se instala sin la página.",
                crate::app::PORT
            );
        } else {
            tracing::info!(
                "Sirviendo la página de la instalación en el puerto {}.",
                crate::app::PORT
            );
        }
        let servers: Vec<_> = listeners
            .into_iter()
            .map(|listener| {
                tokio::spawn(async move {
                    let _ = axum::serve(listener, router()).await;
                })
            })
            .collect();
        if !servers.is_empty() {
            let _ = proxy.send_event(Progress::Serving);
        }
        tracing::info!("Ejecutando el instalador: {}", installer.display());
        // The installer writes its log in %TEMP%\Wavyn-APP-update\install.log: this same folder
        let result = tokio::process::Command::new(installer)
            .args(["/S", "--updated", "--log"])
            .status()
            .await;
        let error = match result {
            Ok(status) if status.success() => None,
            Ok(status) => Some(format!(
                "El instalador ha terminado con el código {}.",
                status.code().unwrap_or(-1)
            )),
            Err(e) => Some(format!("No se ha podido ejecutar el instalador: {e}")),
        };
        match &error {
            None => tracing::info!("Actualización instalada."),
            Some(error) => tracing::error!("{error}"),
        }

        if let Some(mut state) = read_state(&directory) {
            state.status = if error.is_some() {
                InstallStatus::Error
            } else {
                InstallStatus::Done
            };
            state.error = error;
            state.finished_at = Some(now_ms());
            write_state(&directory, &state);
        }

        // The page reads that it finished before the port changes hands
        tokio::time::sleep(Duration::from_millis(1500)).await;
        for server in &servers {
            server.abort();
        }
        tokio::time::sleep(Duration::from_millis(300)).await;
    });
    drop(runtime);

    // The installed app (the folder of the installation in the registry, or the one that started this), also when it
    // failed: the previous version is still there unless its files were already replaced
    let exe = installed_exe()
        .or(app_exe)
        .ok_or_else(|| anyhow::anyhow!("No se encuentra la aplicación instalada."))?;
    tracing::info!("Abriendo {}", exe.display());
    winsys::spawn_detached(&exe, &[])?;
    Ok(())
}

fn installed_exe() -> Option<PathBuf> {
    let key = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .open_subkey(INSTALL_REGISTRY_KEY)
        .ok()?;
    let location: String = key.get_value("InstallLocation").ok()?;
    let exe = Path::new(&location).join(format!("{}.exe", winsys::APP_NAME));
    exe.is_file().then_some(exe)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_log_is_utf16() {
        let mut bytes = vec![0xff, 0xfe];
        for unit in
            "Paso 1/5: Cerrando Wavyn...\r\n\r\nWavyn no está en ejecución.\r\n".encode_utf16()
        {
            bytes.extend(unit.to_le_bytes());
        }
        assert_eq!(
            decode_log(&bytes),
            ["Paso 1/5: Cerrando Wavyn...", "Wavyn no está en ejecución."]
        );
    }
}
