//! The server of the app (server/, in Node): the Twitch/Kick/StreamElements connections, the WebSocket of the overlays
//! (5181), the command channel (5182) and the API (5183, which web.rs passes through as /api). This app starts it, closes
//! with it, and listens on the command channel for what the server asks (the auto-start setting, installing an update).

use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Arc;
use std::time::Duration;

use serde::Deserialize;
use serde_json::{Value, json};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;

use crate::app::App;
use crate::winsys::{self, CREATE_NO_WINDOW};

pub const COMMAND_ADDRESS: (&str, u16) = ("127.0.0.1", 5182);
pub const API_ADDRESS: (&str, u16) = ("127.0.0.1", 5183);

/// How the server is run: the bundled node.exe and server (runtime\ next to the exe), or the repository with tsx watch.
fn command(app: &App) -> anyhow::Result<Command> {
    let mut command = if app.dev {
        let repo = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
        let server = repo.join("server");
        let tsx = repo
            .join("node_modules")
            .join("tsx")
            .join("dist")
            .join("cli.mjs");
        let mut command = Command::new("node");
        command
            .arg(tsx)
            .args(["watch", "--tsconfig", "tsconfig.json", "index.ts"])
            .current_dir(server);
        command
    } else {
        let runtime = app.paths.runtime.clone();
        let node = runtime.join("node.exe");
        let script = runtime.join("server").join("index.js");
        if !node.is_file() || !script.is_file() {
            anyhow::bail!(
                "Falta el servidor de la aplicación en {}. Vuelve a instalar Wavyn.",
                runtime.display()
            );
        }
        let mut command = Command::new(node);
        command
            .arg(script)
            .current_dir(runtime.join("server"))
            .env("NODE_ENV", "production");
        command
    };
    command.creation_flags(CREATE_NO_WINDOW);
    Ok(command)
}

fn log_file(app: &App) -> Option<std::fs::File> {
    let path: PathBuf = app.paths.logs.join("server.log");
    // The previous log is kept as server.old.log
    let _ = std::fs::rename(&path, app.paths.logs.join("server.old.log"));
    std::fs::File::create(path).ok()
}

/// Starts the server. Its output goes to logs\server.log (and to this console in development).
pub fn start(app: &App) -> anyhow::Result<Child> {
    let mut command = command(app)?;
    if app.dev {
        command.stdout(Stdio::inherit()).stderr(Stdio::inherit());
    } else if let Some(file) = log_file(app) {
        let errors = file.try_clone()?;
        command
            .stdout(Stdio::from(file))
            .stderr(Stdio::from(errors));
    } else {
        command.stdout(Stdio::null()).stderr(Stdio::null());
    }
    command.stdin(Stdio::null());
    let child = command.spawn()?;
    tracing::info!("Servidor iniciado (PID {}).", child.id());
    Ok(child)
}

/// Closes the app when the server ends (a crash, or killed from outside), as the Electron app did.
pub async fn watch(app: Arc<App>) {
    loop {
        tokio::time::sleep(Duration::from_millis(500)).await;
        if app.is_shutting_down() {
            return;
        }
        let status = {
            let mut server = app.server.lock().unwrap();
            match server.as_mut() {
                Some(child) => child.try_wait(),
                None => return,
            }
        };
        match status {
            Ok(Some(status)) => {
                tracing::error!("El servidor ha terminado ({status}). Cerrando Wavyn.");
                app.server.lock().unwrap().take();
                app.shutdown();
                return;
            }
            Ok(None) => {}
            Err(e) => tracing::warn!("No se pudo comprobar el servidor: {e}"),
        }
    }
}

/// Kills the server and its children (tsx watch starts another node).
pub fn stop(app: &App) {
    if let Some(mut child) = app.server.lock().unwrap().take() {
        winsys::kill_tree(child.id(), "servidor");
        let _ = child.wait();
    }
}

/// Waits until the API of the server answers.
pub async fn wait_ready(app: &App, timeout: Duration) -> bool {
    let started = std::time::Instant::now();
    while started.elapsed() < timeout {
        if app.is_shutting_down() {
            return false;
        }
        if TcpStream::connect(API_ADDRESS).await.is_ok() {
            return true;
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }
    false
}

// ── Command channel ──────────────────────────────────────────────────────────────────────────────────────────────────

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Configuration {
    #[serde(default)]
    pub auto_start: bool,
    #[serde(default = "yes")]
    pub auto_open_browser: bool,
}

fn yes() -> bool {
    true
}

/// A one-off request to the command server: it answers one line and closes.
async fn request(kind: &str) -> anyhow::Result<Value> {
    let exchange = async {
        let mut stream = TcpStream::connect(COMMAND_ADDRESS).await?;
        stream
            .write_all(format!("{}\n", json!({ "type": kind })).as_bytes())
            .await?;
        let mut line = String::new();
        BufReader::new(stream).read_line(&mut line).await?;
        anyhow::Ok(serde_json::from_str::<Value>(line.trim())?)
    };
    tokio::time::timeout(Duration::from_secs(10), exchange)
        .await
        .map_err(|_| anyhow::anyhow!("El servidor no responde a {kind}."))?
}

/// The settings of the app (src: /settings), kept by the server.
pub async fn configuration() -> anyhow::Result<Configuration> {
    let response = request("application.configuration.get").await?;
    if response.get("success").and_then(Value::as_bool) != Some(true) {
        anyhow::bail!(
            "{}",
            response
                .get("error")
                .and_then(Value::as_str)
                .unwrap_or("No se pudo obtener la configuración.")
        );
    }
    Ok(serde_json::from_value(
        response.get("result").cloned().unwrap_or_default(),
    )?)
}

/// Asks the server to restart its services.
pub async fn restart() -> anyhow::Result<()> {
    let response = request("application.restart").await?;
    tracing::info!("Respuesta del reinicio: {response}");
    Ok(())
}

/// The connection of the app to the command server, kept while the app runs: the server sends it commands through it.
pub async fn listen(app: Arc<App>) {
    while !app.is_shutting_down() {
        if let Ok(mut stream) = TcpStream::connect(COMMAND_ADDRESS).await {
            tracing::info!("Conectado al canal de comandos.");
            let hello = format!("{}\n", json!({ "type": "electron.connect" }));
            if stream.write_all(hello.as_bytes()).await.is_ok() {
                let mut lines = BufReader::new(stream).lines();
                while let Ok(Some(line)) = lines.next_line().await {
                    let line = line.trim();
                    if line.is_empty() {
                        continue;
                    }
                    match serde_json::from_str::<Value>(line) {
                        Ok(message) => handle_command(&app, message),
                        Err(e) => tracing::warn!("Mensaje no válido del servidor: {e}"),
                    }
                }
            }
            if !app.is_shutting_down() {
                tracing::info!("Canal de comandos cerrado. Reintentando...");
            }
        }
        tokio::time::sleep(Duration::from_secs(2)).await;
    }
}

fn handle_command(app: &Arc<App>, message: Value) {
    let data = message.get("data").cloned().unwrap_or(Value::Null);
    match message.get("type").and_then(Value::as_str) {
        Some("electron.connected") => tracing::info!("Canal de comandos listo."),
        Some("application.settings.update") => {
            if let Some(enabled) = data.get("autoStart").and_then(Value::as_bool) {
                app.apply_auto_start(enabled);
            }
        }
        Some("application.update.install") => {
            match data.get("installerPath").and_then(Value::as_str) {
                Some(path) => {
                    if let Err(e) = app.run_installer(Path::new(path)) {
                        tracing::error!("Error ejecutando la actualización: {e}");
                    }
                }
                None => tracing::error!("Comando de instalación sin installerPath."),
            }
        }
        Some(other) => tracing::debug!("Comando ignorado: {other}"),
        None => {}
    }
}
