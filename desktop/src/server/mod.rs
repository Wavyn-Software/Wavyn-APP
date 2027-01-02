//! The server of the app, in this process (it was server/, in Node): the database, the WebSocket of the overlays (5181),
//! the API (/api, in the router of web.rs) and the connections to StreamElements, Twitch, Kick and YouTube.

use crate::i18n::tr;

pub mod alerts;
pub mod api;
pub mod cache;
pub mod chat;
pub mod chat_cache;
pub mod commands;
pub mod controls;
pub mod db;
pub mod health;
pub mod js;
pub mod kick;
pub mod moderation;
pub mod moderators;
pub mod oauth;
pub mod pages;
pub mod programs;
pub mod redemptions;
pub mod settings;
pub mod shared_log;
pub mod status;
pub mod storage;
pub mod streamelements;
pub mod timers;
pub mod tts;
pub mod twitch;
pub mod update;
pub mod viewer;
pub mod viewers;
pub mod voices;
pub mod ws;
pub mod youtube;

use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex, OnceLock};
use std::time::Duration;

pub const TWITCH: &str = "twitch";
pub const KICK: &str = "kick";
pub const YOUTUBE: &str = "youtube";
pub const PLATFORMS: [&str; 3] = [TWITCH, KICK, YOUTUBE];

/// The API of Wavyn (server-backend): updates, changelog, OAuth and the Kick webhooks.
pub const BACKEND: &str = "https://bcknd.xtomanuel.dev";

/// The address of the page, for the links the server makes (the local badges of Kick...).
pub const WEB: &str = "http://localhost:5180";

pub fn is_platform(platform: &str) -> bool {
    PLATFORMS.contains(&platform)
}

/// The folders of the data (%APPDATA%\Wavyn-APP).
pub mod paths {
    use std::path::PathBuf;

    pub fn main() -> PathBuf {
        let appdata = std::env::var_os("APPDATA").unwrap_or_else(|| ".".into());
        PathBuf::from(appdata).join("Wavyn-APP")
    }

    pub fn storage() -> PathBuf {
        main().join("Storage")
    }

    pub fn database() -> PathBuf {
        main().join("Database")
    }

    pub fn assets() -> PathBuf {
        storage().join("Assets")
    }

    pub fn create() {
        let _ = std::fs::create_dir_all(database());
        let _ = std::fs::create_dir_all(assets());
    }
}

/// The types of the messages of the WebSocket (shared/socket/MessageType.ts).
pub mod msg {
    pub const ALERT_SHOW: &str = "alert.show";
    pub const ALERT_END: &str = "alert.end";
    pub const ALERT_AUDIO_ENDED: &str = "alert.audio-ended";
    pub const ALERTS_UPDATED: &str = "alerts.updated";
    pub const ALERT_OVERLAY_CONNECT: &str = "alert.overlay.connect";
    pub const ALERT_OVERLAY_DISCONNECT: &str = "alert.overlay.disconnect";
    pub const ALERT_OVERLAY_GET_STATUS: &str = "alert.overlay.get-status";
    pub const ALERT_OVERLAY_STATUS: &str = "alert.overlay.status";
    pub const ALERT_SCHEDULER_PAUSE: &str = "alert.scheduler.pause";
    pub const ALERT_SCHEDULER_RESUME: &str = "alert.scheduler.resume";
    pub const ALERT_SCHEDULER_STATUS: &str = "alert.scheduler.status";
    pub const ALERT_SCHEDULER_GET_STATUS: &str = "alert.scheduler.get-status";

    pub const CHAT_CACHE_GET: &str = "chat.cache.get";
    pub const CHAT_CACHE_STATE: &str = "chat.cache.state";
    pub const CHAT_CACHE_REMOVE: &str = "chat.cache.remove";
    pub const CHAT_CACHE_REMOVE_BY_USER: &str = "chat.cache.remove-by-user";
    pub const CHAT_CACHE_CLEAR: &str = "chat.cache.clear";
    pub const CHAT_MESSAGE: &str = "chat.message";
    pub const CHAT_COMMANDS: &str = "chat.commands";
    pub const AUTOMOD_HELD: &str = "chat.automod.held";
    pub const REDEMPTION_UPDATED: &str = "chat.redemption.updated";

    pub const APPLICATION_GET_STATUS: &str = "application.get-status";
    pub const APPLICATION_STATUS: &str = "application.status";
    pub const APPLICATION_STATUS_UPDATED: &str = "application.status.updated";
    pub const LANGUAGE_CHANGED: &str = "application.language-changed";
    pub const UPDATE_AVAILABLE: &str = "application.update-available";
    pub const PLATFORM_DISCONNECTED: &str = "application.platform-disconnected";

    /// How the timers are going (timers.rs).
    /// A setting of an overlay changed from outside its panel (controls.rs).
    pub const OVERLAY_CHANGED: &str = "overlay.changed";
    /// The controls for other programs (controls.rs).
    pub const CONTROLS_SUBSCRIBE: &str = "controls.subscribe";
    pub const CONTROLS_STATE: &str = "controls.state";
    pub const CONTROLS_RUN: &str = "controls.run";
    pub const CONTROLS_RESULT: &str = "controls.result";

    pub const TIMERS_STATE: &str = "timers.state";

    /// The overlay of the text to speech (tts.rs).
    pub const TTS_SPEAK: &str = "tts.speak";
    pub const TTS_OVERLAY_CONNECT: &str = "tts.overlay.connect";
    pub const TTS_OVERLAY_DISCONNECT: &str = "tts.overlay.disconnect";

    pub const STREAMELEMENTS_MODERATION: &str = "streamelements.moderation";

    /// A new action in the history of moderation (viewer::log): the panels read it again.
    pub const MODERATION_LOG_UPDATED: &str = "moderation.log.updated";
}

/// An error with a message for the user (shown as it is in the toast) and the HTTP status the API answers with it.
#[derive(Debug)]
pub struct UserError {
    pub status: u16,
    pub message: String,
}

impl std::fmt::Display for UserError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for UserError {}

pub fn user_error(status: u16, message: impl Into<String>) -> anyhow::Error {
    anyhow::Error::new(UserError {
        status,
        message: message.into(),
    })
}

/// The HTTP client of the server (StreamElements, Twitch, Kick, YouTube, the backend...).
pub fn http() -> &'static reqwest::Client {
    static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
        reqwest::Client::builder()
            .user_agent(concat!("Wavyn-APP/", env!("WAVYN_VERSION")))
            .connect_timeout(Duration::from_secs(15))
            .build()
            .expect("http client")
    });
    &CLIENT
}

/// What the server asks of the desktop app: applying the auto-start setting and running the downloaded installer.
pub trait Host: Send + Sync {
    /// The texts outside the page (the menu of the tray) are in another language.
    fn language_changed(&self);
    fn apply_auto_start(&self, enabled: bool);
    fn install_update(&self, installer: &Path, version: Option<&str>) -> anyhow::Result<()>;
    /// The folder of the logs (logs\ of the app).
    fn logs(&self) -> PathBuf;
}

static HOST: OnceLock<Box<dyn Host>> = OnceLock::new();

pub fn host() -> Option<&'static dyn Host> {
    HOST.get().map(|host| host.as_ref())
}

/// An error of a provider, with the payload that caused it: written to logs\crash-<time>.txt and sent to Sentry with
/// everything needed to fix it, without asking the user for the file.
pub fn crash_log(
    provider: &str,
    platform: &str,
    kind: &str,
    error: &str,
    payload: &serde_json::Value,
) {
    if let Some(directory) = host().map(Host::logs) {
        let now = chrono::Utc::now();
        let iso = now.to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let name = iso.replace('T', "_").replace(':', "-").replace('Z', "");
        let file = directory.join(format!("crash-{name}.txt"));
        let content = format!(
            "[{iso}]\n\nProvider: {provider}\nPlatform: {platform}\nEvent type: {kind}\n\nError:\n{error}\n\nStreamElements payload:\n{}\n",
            serde_json::to_string_pretty(payload).unwrap_or_default()
        );
        let _ = std::fs::create_dir_all(&directory);
        if let Err(e) = std::fs::write(&file, content) {
            tracing::warn!("[CrashLog] No se pudo crear {}: {e}", file.display());
        }
    }
    report_crash(provider, platform, kind, error, payload);
}

/// The message has no data that changes (one issue per provider, platform and type); the rest goes in the fields.
fn report_crash(
    provider: &str,
    platform: &str,
    kind: &str,
    error: &str,
    payload: &serde_json::Value,
) {
    let payload = payload.to_string();
    tracing::error!(
        tags.provider = provider,
        tags.platform = platform,
        tags.event_type = kind,
        detail = error,
        payload,
        "[CrashLog] {provider} ({platform}): evento \"{kind}\""
    );
}

// ── The application (server/services/ApplicationService.ts) ─────────────────────────────────────────────────────────

static STATE: Mutex<&'static str> = Mutex::new("stopped");
/// One start or stop at a time.
static LIFECYCLE: LazyLock<tokio::sync::Mutex<bool>> =
    LazyLock::new(|| tokio::sync::Mutex::new(false));

pub fn state() -> &'static str {
    *STATE.lock().unwrap()
}

fn set_state(state: &'static str) {
    {
        let mut current = STATE.lock().unwrap();
        if *current == state {
            return;
        }
        *current = state;
    }
    status::notify_changed();
}

/// The database and the defaults, before anything else (server/application/bootstrap.ts).
pub fn bootstrap(host: Box<dyn Host>) -> anyhow::Result<()> {
    let _ = HOST.set(host);
    paths::create();
    db::init()?;
    // The chat cache was kept in SQLite before
    for suffix in ["", "-wal", "-shm"] {
        let _ = std::fs::remove_file(paths::database().join(format!("chat-cache.db{suffix}")));
    }
    settings::initialize_defaults()?;
    settings::localize_defaults();
    settings::set_logged(settings::LANGUAGE, crate::i18n::language());
    settings::set_logged(
        crate::errors::SETTING,
        &crate::errors::allowed().to_string(),
    );
    Ok(())
}

/// Starts the modules in order (server/modules/register.ts); if one fails, the started ones are closed.
async fn initialize_modules() -> anyhow::Result<()> {
    if let Err(e) = ws::initialize().await {
        shutdown_modules().await;
        return Err(e);
    }
    health::initialize();
    streamelements::initialize().await;
    moderation::initialize();
    oauth::initialize();
    alerts::SCHEDULER.initialize();
    twitch::initialize().await;
    kick::initialize().await;
    youtube::initialize().await;
    tts::initialize();
    controls::initialize();
    moderators::initialize();
    Ok(())
}

/// Closes the modules in the reverse order.
async fn shutdown_modules() {
    moderators::shutdown();
    controls::shutdown();
    tts::shutdown();
    youtube::shutdown().await;
    kick::shutdown().await;
    twitch::shutdown().await;
    alerts::SCHEDULER.shutdown();
    oauth::shutdown();
    moderation::shutdown();
    streamelements::shutdown();
    health::shutdown();
    ws::shutdown();
}

pub async fn initialize() -> anyhow::Result<()> {
    let mut started = LIFECYCLE.lock().await;
    if *started {
        return Ok(());
    }
    set_state("starting");
    match initialize_modules().await {
        Ok(()) => {
            *started = true;
            set_state("running");
            tracing::info!("Aplicación iniciada.");
            Ok(())
        }
        Err(e) => {
            set_state("stopped");
            Err(e)
        }
    }
}

pub async fn shutdown() {
    let mut started = LIFECYCLE.lock().await;
    if !*started {
        return;
    }
    set_state("stopping");
    shutdown_modules().await;
    *started = false;
    set_state("stopped");
    db::close();
    tracing::info!("Aplicación detenida.");
}

/// Downloads the update (the state goes to "updating").
pub fn start_update(version: Option<&str>) -> serde_json::Value {
    set_state("updating");
    update::start(version)
}

/// Installs the downloaded update (`version`, the one the page shows): the desktop app closes everything and its
/// updater runs the installer.
pub fn install_update(version: Option<&str>) -> anyhow::Result<PathBuf> {
    let installer = update::installer_path()
        .ok_or_else(|| anyhow::anyhow!(tr!("desktop.mod.thereIsNoInstallerReady")))?;
    update::mark_installing()?;
    if let Some(host) = host()
        && let Err(e) = host.install_update(&installer, version)
    {
        update::installing_failed();
        return Err(e);
    }
    Ok(installer)
}

// ── The platforms (server/commands/handlers/PlatformCommands.ts) ────────────────────────────────────────────────────

/// Connects again the events of the account connected in Wavyn (EventSub of Twitch, webhooks of Kick).
async fn restart_events(platform: &str) {
    match platform {
        TWITCH => twitch::restart().await,
        KICK => kick::restart().await,
        _ => {}
    }
}

fn platforms_of(platform: Option<&str>) -> Vec<&'static str> {
    PLATFORMS
        .into_iter()
        .filter(|p| platform.is_none_or(|only| only == *p))
        .collect()
}

/// The account of a platform was connected or disconnected (OAuth, or automatically: the panels show a toast).
pub async fn platform_account_changed(platform: &str, disconnect_reason: Option<String>) {
    if let Some(reason) = disconnect_reason {
        ws::publish(
            msg::PLATFORM_DISCONNECTED,
            serde_json::json!({ "platform": platform, "reason": reason }),
        );
    }
    viewers::forget(platform).await;
    Box::pin(restart_events(platform)).await;
}

/// Reconnecting from the dashboard: StreamElements (recovering the missed activities) and the events of a platform, or of
/// every one and the API of Wavyn.
pub async fn platform_reconnect(platform: Option<&str>) {
    if platform.is_none() {
        tokio::spawn(health::check());
    }
    let tasks = platforms_of(platform)
        .into_iter()
        .map(|current| async move {
            streamelements::reconnect(Some(current), true);
            restart_events(current).await;
        });
    futures_util::future::join_all(tasks).await;
    status::notify_changed();
}

/// Refreshing the status: checks the connections without cutting the ones that work; only the stopped ones start.
pub async fn platform_check(platform: Option<&str>) {
    let platforms = futures_util::future::join_all(platforms_of(platform).into_iter().map(
        |current| async move {
            streamelements::ensure_connected(current);
            match current {
                TWITCH => twitch::check_status().await,
                KICK => kick::check_status().await,
                _ => {}
            }
        },
    ));
    if platform.is_none() {
        tokio::join!(health::check(), platforms);
    } else {
        platforms.await;
    }
    status::notify_changed();
}

#[cfg(test)]
mod crash_tests {
    use tracing_subscriber::prelude::*;

    #[test]
    fn sentry_gets_the_whole_error() {
        let payload = serde_json::json!({ "type": "new", "data": { "amount": 5 } });
        let events = sentry::test::with_captured_events(|| {
            let layer = sentry::integrations::tracing::ErrorLayer::new();
            tracing::subscriber::with_default(tracing_subscriber::registry().with(layer), || {
                super::report_crash("streamelements", "twitch", "new", "Sin alerta", &payload);
            });
        });
        assert_eq!(events.len(), 1);
        let event = serde_json::to_value(&events[0]).unwrap();
        assert_eq!(event["tags"]["platform"], "twitch");
        assert_eq!(event["tags"]["event_type"], "new");
        let fields = &event["contexts"]["Rust Tracing Fields"];
        assert_eq!(fields["detail"], "Sin alerta");
        assert_eq!(fields["payload"], payload.to_string());
    }
}
