//! The state of the app and what it does: starting (the ports, the server, the page in the browser), the notifications,
//! restarting, updates and closing.

use std::path::{Path, PathBuf};
use std::process::Child;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex as StdMutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use crate::backend;
use crate::update;
use crate::winsys::{self, APP_NAME, NOTIFICATION_PROTOCOL, escape_xml, icon_uri};

/// The page and the API (web.rs).
pub const PORT: u16 = 5180;
/// The ports of the server: the WebSocket of the overlays, the command channel and the API.
const SERVER_PORTS: [u16; 3] = [5181, 5182, 5183];
const ALL_PORTS: [u16; 4] = [PORT, 5181, 5182, 5183];
const LOCAL_URL: &str = "http://localhost:5180";
pub const UPDATE_PAGE_URL: &str = "http://localhost:5180/update";
/// The installer the server downloads (server/services/UpdateService.ts), in the temporary folder.
const INSTALLER_NAME: &str = "Wavyn-APP-update.exe";
/// The mark of an update older than this (an installation that failed, the app opened by hand later) doesn't count.
const UPDATE_MARKER_MAX_AGE_MS: u128 = 15 * 60_000;
/// The errors of this process (the server and the pages have their own Sentry, config/app.ts). Not a secret.
const SENTRY_DSN: &str = "https://e6177d39802d9f85c2829aded1acb32e@o4512566487482368.ingest.de.sentry.io/4512568419090512";

/// What the thread of the tray (the main one) is asked to do.
#[derive(Debug)]
pub enum UiEvent {
    /// Create the tray icon (the server is answering).
    ShowTray,
    /// The available version changed.
    UpdateTray,
    Quit,
    Menu(tray_icon::menu::MenuId),
    Tray(tray_icon::TrayIconEvent),
}

pub struct Paths {
    /// The folder of the Electron app, kept: the logs, the mark of an update and launcher.json. The data of the server
    /// (the database, the files) are in %APPDATA%\Wavyn-APP.
    pub user_data: PathBuf,
    pub update_marker: PathBuf,
    pub launcher: PathBuf,
    pub logs: PathBuf,
    /// The page (pnpm build, build/client), web\ next to the exe.
    pub web: PathBuf,
    pub icons: PathBuf,
    /// node.exe and the server (scripts/build-server.mjs), runtime\ next to the exe.
    pub runtime: PathBuf,
}

impl Paths {
    pub fn new(dev: bool) -> Self {
        let app_data = std::env::var_os("APPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(std::env::temp_dir);
        let user_data = app_data.join(APP_NAME);
        let (web, icons, runtime) = if dev {
            let repo = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
            (
                repo.join("build").join("client"),
                repo.join("icons"),
                repo.join("dist").join("runtime"),
            )
        } else {
            let exe_dir = std::env::current_exe()
                .ok()
                .and_then(|p| p.parent().map(Path::to_path_buf))
                .unwrap_or_default();
            (
                exe_dir.join("web"),
                exe_dir.join("icons"),
                exe_dir.join("runtime"),
            )
        };
        Self {
            update_marker: user_data.join("update-in-progress"),
            launcher: user_data.join("launcher.json"),
            logs: user_data.join("logs"),
            user_data,
            web,
            icons,
            runtime,
        }
    }

    pub fn icon(&self, name: &str) -> PathBuf {
        self.icons.join(name)
    }
}

pub struct App {
    pub version: &'static str,
    /// `--dev`: development, from the repository (never starts with Windows nor opens the browser by itself).
    pub dev: bool,
    /// `--dev --vite`: the pages come from Vite (pnpm dev:web) instead of build/client.
    pub vite: bool,
    pub paths: Paths,
    /// For bcknd.
    pub http: reqwest::Client,
    /// For the server and Vite: without redirects (the page follows them) nor time limit (the downloads).
    pub local_http: reqwest::Client,
    pub server: StdMutex<Option<Child>>,
    available_version: StdMutex<Option<String>>,
    ui: StdMutex<tao::event_loop::EventLoopProxy<UiEvent>>,
    tasks: StdMutex<Vec<tokio::task::JoinHandle<()>>>,
    runtime: tokio::runtime::Handle,
    launched: AtomicBool,
    shutting_down: AtomicBool,
    retrying_port: AtomicBool,
    port_action_selected: AtomicBool,
    port_toast: StdMutex<Option<windows::UI::Notifications::ToastNotification>>,
    sentry: StdMutex<Option<sentry::ClientInitGuard>>,
}

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

/// Whether nothing listens on the port (on any address).
async fn port_free(port: u16) -> bool {
    tokio::net::TcpListener::bind(("0.0.0.0", port))
        .await
        .is_ok()
        && tokio::net::TcpListener::bind(("127.0.0.1", port))
            .await
            .is_ok()
}

async fn port_owners(ports: Vec<u16>) -> Vec<winsys::PortOwner> {
    tokio::task::spawn_blocking(move || winsys::port_owners(&ports))
        .await
        .unwrap_or_default()
}

impl App {
    pub fn new(
        dev: bool,
        vite: bool,
        paths: Paths,
        ui: tao::event_loop::EventLoopProxy<UiEvent>,
        runtime: tokio::runtime::Handle,
    ) -> Arc<Self> {
        let version = env!("WAVYN_VERSION");
        let http = reqwest::Client::builder()
            .user_agent(format!("wavyn-app/{version}"))
            .connect_timeout(Duration::from_secs(15))
            .timeout(Duration::from_secs(30))
            .build()
            .expect("HTTP client");
        let local_http = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .no_proxy()
            .connect_timeout(Duration::from_secs(5))
            .build()
            .expect("HTTP client");
        Arc::new(Self {
            version,
            dev,
            vite,
            paths,
            http,
            local_http,
            server: StdMutex::new(None),
            available_version: StdMutex::new(None),
            ui: StdMutex::new(ui),
            tasks: StdMutex::new(Vec::new()),
            runtime,
            launched: AtomicBool::new(false),
            shutting_down: AtomicBool::new(false),
            retrying_port: AtomicBool::new(false),
            port_action_selected: AtomicBool::new(false),
            port_toast: StdMutex::new(None),
            sentry: StdMutex::new(None),
        })
    }

    fn send_ui(&self, event: UiEvent) {
        let _ = self.ui.lock().unwrap().send_event(event);
    }

    pub fn is_shutting_down(&self) -> bool {
        self.shutting_down.load(Ordering::SeqCst)
    }

    pub fn available_version(&self) -> Option<String> {
        self.available_version.lock().unwrap().clone()
    }

    pub fn apply_auto_start(&self, enabled: bool) {
        if self.dev {
            return;
        }
        match winsys::set_auto_start(enabled) {
            Ok(()) => tracing::info!(
                "Inicio con Windows {}.",
                if enabled { "activado" } else { "desactivado" }
            ),
            Err(e) => tracing::warn!("No se pudo cambiar el inicio con Windows: {e}"),
        }
    }

    pub fn open_browser(&self) {
        winsys::open_in_browser(LOCAL_URL);
    }

    fn icon_path(&self) -> PathBuf {
        self.paths.icon("Wavyn-APP.ico")
    }

    fn spawn_task(&self, task: impl std::future::Future<Output = ()> + Send + 'static) {
        let handle = self.runtime.spawn(task);
        self.tasks.lock().unwrap().push(handle);
    }

    // ── Start ────────────────────────────────────────────────────────────────────────────────────────────────────────

    /// Main start, on the runtime: the ports must be free (else a notification asks to close what holds them).
    pub async fn start(self: Arc<Self>, argv: Vec<String>) {
        tracing::info!(
            "Iniciando Wavyn - APP v{}{}",
            self.version,
            if self.dev { " (desarrollo)" } else { "" }
        );
        // Before anything else: the notifications it can show (ports in use, update) need the name and the icon
        if let Err(e) = winsys::register_identity(&self.paths.icons, self.dev) {
            tracing::warn!("No se pudo registrar la identidad de las notificaciones: {e}");
        }
        if let Err(e) = crate::instance::serve_control(self.clone()).await {
            tracing::error!("No se pudo iniciar el servidor de control: {e}");
        }
        match self.bind().await {
            Some(listeners) => self.launch(listeners, argv).await,
            None => {
                let owners = port_owners(ALL_PORTS.to_vec()).await;
                self.show_port_error(owners);
            }
        }
    }

    /// The listeners of the page (localhost: IPv4 and, if possible, IPv6), if all the ports are free.
    async fn bind(&self) -> Option<Vec<tokio::net::TcpListener>> {
        for port in SERVER_PORTS {
            if !port_free(port).await {
                return None;
            }
        }
        let ipv4 = tokio::net::TcpListener::bind(("127.0.0.1", PORT))
            .await
            .ok()?;
        let mut listeners = vec![ipv4];
        if let Ok(ipv6) = tokio::net::TcpListener::bind(("::1", PORT)).await {
            listeners.push(ipv6);
        }
        Some(listeners)
    }

    /// The server, the page, the tray and the updates, with the ports free.
    async fn launch(self: Arc<Self>, listeners: Vec<tokio::net::TcpListener>, argv: Vec<String>) {
        match backend::start(&self) {
            Ok(child) => *self.server.lock().unwrap() = Some(child),
            Err(e) => {
                tracing::error!("No se pudo iniciar el servidor: {e}");
                winsys::notify_text(
                    &self.icon_path(),
                    &format!("{APP_NAME} no puede iniciarse"),
                    &e.to_string(),
                );
                self.shutdown();
                return;
            }
        }
        self.spawn_task(backend::watch(self.clone()));

        let router = crate::web::router(self.clone());
        for listener in listeners {
            let router = router.clone();
            self.spawn_task(async move {
                if let Err(e) = axum::serve(listener, router).await {
                    tracing::error!("El servidor de la página se ha detenido: {e}");
                }
            });
        }
        tracing::info!("Página en {LOCAL_URL}");
        self.launched.store(true, Ordering::SeqCst);

        // tsx compiles the server on the first start in development
        let timeout = Duration::from_secs(if self.dev { 120 } else { 60 });
        if !backend::wait_ready(&self, timeout).await {
            if !self.is_shutting_down() {
                tracing::error!("El servidor no responde. Cerrando Wavyn.");
                winsys::notify_text(
                    &self.icon_path(),
                    &format!("{APP_NAME} no puede iniciarse"),
                    "El servidor de la aplicación no responde. Revisa logs\\server.log.",
                );
                self.shutdown();
            }
            return;
        }
        tracing::info!("Servidor listo.");
        self.send_ui(UiEvent::ShowTray);
        self.spawn_task(backend::listen(self.clone()));

        let configuration = match backend::configuration().await {
            Ok(configuration) => configuration,
            Err(e) => {
                tracing::warn!("No se pudo obtener la configuración: {e}");
                backend::Configuration {
                    auto_start: false,
                    auto_open_browser: true,
                }
            }
        };
        self.apply_auto_start(configuration.auto_start);

        // Opened from a notification left in the Action Center while the app wasn't running: that page is opened instead
        if !self.handle_protocol_args(&argv) {
            if self.consume_update_marker() {
                tracing::info!(
                    "Arranque tras una actualización: la página abierta se recarga sola. No se abre otra pestaña."
                );
            } else if configuration.auto_open_browser && !self.dev {
                self.open_unless_open().await;
            }
        }

        self.start_sentry();
        let app = self.clone();
        self.spawn_task(async move { app.check_for_updates(false).await });
        self.spawn_task(update::subscribe(self.clone()));
        tracing::info!("Wavyn - APP ejecutándose en segundo plano.");
    }

    fn start_sentry(&self) {
        if self.dev || self.sentry.lock().unwrap().is_some() {
            return;
        }
        let Ok(dsn) = SENTRY_DSN.parse::<sentry::types::Dsn>() else {
            return;
        };
        let mut options = sentry::ClientOptions::default();
        options.dsn = Some(dsn);
        options.release = Some(format!("wavyn-app@{}", self.version).into());
        options.environment = Some("production".into());
        options.server_name = Some("desktop".into());
        let guard = sentry::init(options);
        *self.sentry.lock().unwrap() = Some(guard);
    }

    /// How many pages of the app are open in the browser (they tell the server, src/components/PagePresence).
    async fn open_pages(&self) -> usize {
        let url = format!(
            "http://{}:{}/api/app-presence",
            backend::API_ADDRESS.0,
            backend::API_ADDRESS.1
        );
        let response = self
            .local_http
            .get(url)
            .timeout(Duration::from_secs(5))
            .send()
            .await;
        match response {
            Ok(response) => response
                .json::<serde_json::Value>()
                .await
                .ok()
                .and_then(|v| v.get("openPages").and_then(serde_json::Value::as_u64))
                .unwrap_or(0) as usize,
            Err(e) => {
                tracing::warn!("No se pudo comprobar si hay páginas abiertas: {e}");
                0
            }
        }
    }

    async fn open_unless_open(&self) {
        if self.open_pages().await > 0 {
            tracing::info!("Wavyn ya está abierto en el navegador. No se abre otra ventana.");
        } else {
            self.open_browser();
        }
    }

    /// Whether this start comes right after an update installed from the page (run_installer), deleting the mark.
    fn consume_update_marker(&self) -> bool {
        let Ok(text) = std::fs::read_to_string(&self.paths.update_marker) else {
            return false;
        };
        let _ = std::fs::remove_file(&self.paths.update_marker);
        text.trim()
            .parse::<u128>()
            .is_ok_and(|at| now_ms().saturating_sub(at) < UPDATE_MARKER_MAX_AGE_MS)
    }

    /// Opening the app again while it runs (its shortcut, a notification): the action of the notification, or the app in
    /// the browser unless a page is already open there.
    pub fn second_instance(self: &Arc<Self>, argv: Vec<String>) {
        if self.handle_protocol_args(&argv) {
            return;
        }
        // Still waiting for the ports to be freed: there's nothing to open yet
        if !self.launched.load(Ordering::SeqCst) {
            if !self.retrying_port.load(Ordering::SeqCst) {
                let app = self.clone();
                self.runtime.spawn(async move {
                    let owners = port_owners(ALL_PORTS.to_vec()).await;
                    app.show_port_error(owners);
                });
            }
            return;
        }
        let app = self.clone();
        self.runtime.spawn(async move {
            if app.open_pages().await == 0 {
                app.open_browser();
                return;
            }
            tracing::info!("Wavyn ya está abierto en el navegador. No se abre otra ventana.");
            let open_uri = format!("{NOTIFICATION_PROTOCOL}://notification/open");
            winsys::notify(&format!(
                r#"<toast duration="short" launch="{open_uri}" activationType="protocol"><visual><binding template="ToastGeneric"><image placement="appLogoOverride" src="{}" /><text>{} ya está abierto</text><text>Ya hay una ventana de Wavyn abierta en el navegador.</text></binding></visual><actions><action content="Abrir otra ventana" arguments="{open_uri}" activationType="protocol" /></actions></toast>"#,
                icon_uri(&app.icon_path()),
                escape_xml(APP_NAME)
            ));
        });
    }

    /// Runs the notification action of the arguments, if there is one. Returns whether there was one.
    fn handle_protocol_args(self: &Arc<Self>, argv: &[String]) -> bool {
        let prefix = format!("{NOTIFICATION_PROTOCOL}://notification/");
        let Some(uri) = argv
            .iter()
            .find(|arg| arg.to_lowercase().starts_with(&prefix))
        else {
            return false;
        };
        let action = uri[prefix.len()..].trim_matches('/').to_lowercase();
        match action.as_str() {
            "port-retry" => {
                self.port_action_selected.store(true, Ordering::SeqCst);
                let app = self.clone();
                self.runtime
                    .spawn(async move { app.retry_after_freeing_ports().await });
            }
            "app-quit" => {
                self.port_action_selected.store(true, Ordering::SeqCst);
                tracing::info!("El usuario ha cerrado Wavyn desde la notificación de los puertos.");
                self.shutdown();
            }
            "update" => winsys::open_in_browser(UPDATE_PAGE_URL),
            "open" => self.open_browser(),
            "postpone" => tracing::info!("Actualización pospuesta."),
            other => tracing::warn!("Acción de notificación desconocida: {other}"),
        }
        true
    }

    // ── Ports in use ─────────────────────────────────────────────────────────────────────────────────────────────────

    /// Ports in use, with the actions Reintentar (closes what holds them and starts again) and Cerrar. Dismissing the
    /// notification closes the app.
    fn show_port_error(self: &Arc<Self>, owners: Vec<winsys::PortOwner>) {
        let processes = if owners.is_empty() {
            "otra aplicación".to_string()
        } else {
            owners
                .iter()
                .map(|o| format!("{} (PID {}, puerto {})", o.name, o.pid, o.port))
                .collect::<Vec<_>>()
                .join(", ")
        };
        tracing::error!("Puertos ocupados por: {processes}");
        self.port_action_selected.store(false, Ordering::SeqCst);
        if let Some(previous) = self.port_toast.lock().unwrap().take()
            && let Ok(notifier) =
                windows::UI::Notifications::ToastNotificationManager::CreateToastNotifierWithId(
                    &windows::core::HSTRING::from(winsys::APP_USER_MODEL_ID),
                )
        {
            let _ = notifier.Hide(&previous);
        }
        // scenario="reminder": it stays on screen until a button is used
        let xml = format!(
            r#"<toast scenario="reminder"><visual><binding template="ToastGeneric"><image placement="appLogoOverride" src="{icon}" /><text>{name} no puede iniciarse</text><text>Los puertos que necesita están ocupados por {processes}.</text><text>Reintentar cerrará esos procesos y volverá a iniciar Wavyn.</text></binding></visual><actions><action content="Reintentar" arguments="{p}://notification/port-retry" activationType="protocol" /><action content="Cerrar" arguments="{p}://notification/app-quit" activationType="protocol" /></actions></toast>"#,
            icon = icon_uri(&self.icon_path()),
            name = escape_xml(APP_NAME),
            processes = escape_xml(&processes),
            p = NOTIFICATION_PROTOCOL,
        );
        let toast = match winsys::show_toast(&xml) {
            Ok(toast) => toast,
            Err(e) => {
                tracing::error!("Error mostrando la notificación de los puertos: {e}");
                self.shutdown();
                return;
            }
        };
        let app = Arc::downgrade(self);
        let handler =
            windows::Foundation::TypedEventHandler::new(
                move |_,
                      args: windows::core::Ref<
                    windows::UI::Notifications::ToastDismissedEventArgs,
                >| {
                    let user_closed =
                        args.as_ref()
                            .and_then(|a| a.Reason().ok())
                            .is_some_and(|r| {
                                r == windows::UI::Notifications::ToastDismissalReason::UserCanceled
                            });
                    if let (true, Some(app)) = (user_closed, app.upgrade()) {
                        let runtime = app.runtime.clone();
                        runtime.spawn(async move {
                            // The action of a button arrives through a second instance, which can come after this event
                            tokio::time::sleep(Duration::from_millis(1500)).await;
                            if !app.port_action_selected.load(Ordering::SeqCst)
                                && !app.retrying_port.load(Ordering::SeqCst)
                                && !app.launched.load(Ordering::SeqCst)
                            {
                                tracing::info!(
                                    "Notificación de los puertos cerrada. Cerrando Wavyn."
                                );
                                app.shutdown();
                            }
                        });
                    }
                    Ok(())
                },
            );
        let _ = toast.Dismissed(&handler);
        *self.port_toast.lock().unwrap() = Some(toast);
    }

    async fn retry_after_freeing_ports(self: Arc<Self>) {
        if self.launched.load(Ordering::SeqCst) || self.retrying_port.swap(true, Ordering::SeqCst) {
            return;
        }
        let owners = port_owners(ALL_PORTS.to_vec()).await;
        let mut killed = std::collections::HashSet::new();
        for owner in &owners {
            if !killed.insert(owner.pid) {
                continue;
            }
            let (pid, name) = (owner.pid, format!("{} (puerto {})", owner.name, owner.port));
            let _ = tokio::task::spawn_blocking(move || winsys::kill_tree(pid, &name)).await;
        }
        tokio::time::sleep(Duration::from_millis(750)).await;
        match self.bind().await {
            Some(listeners) => {
                tracing::info!("Puertos liberados.");
                self.retrying_port.store(false, Ordering::SeqCst);
                self.launch(listeners, Vec::new()).await;
            }
            None => {
                self.retrying_port.store(false, Ordering::SeqCst);
                let owners = port_owners(ALL_PORTS.to_vec()).await;
                self.show_port_error(owners);
            }
        }
    }

    // ── Updates ──────────────────────────────────────────────────────────────────────────────────────────────────────

    /// Marks the new version in the tray and notifies it (once per version).
    pub fn notify_update(&self, version: String) {
        {
            let mut available = self.available_version.lock().unwrap();
            if available.as_deref() == Some(version.as_str()) {
                return;
            }
            *available = Some(version.clone());
        }
        tracing::info!("Nueva versión disponible: v{version}");
        self.send_ui(UiEvent::UpdateTray);
        self.show_update_notification(&version);
    }

    fn show_update_notification(&self, version: &str) {
        let update_uri = format!("{NOTIFICATION_PROTOCOL}://notification/update");
        winsys::notify(&format!(
            r#"<toast duration="short" launch="{update_uri}" activationType="protocol"><visual><binding template="ToastGeneric"><image placement="appLogoOverride" src="{}" /><text>Nueva versión de {}</text><text>La versión v{} ya está disponible.</text></binding></visual><actions><action content="Ver actualización" arguments="{update_uri}" activationType="protocol" /><action content="Más tarde" arguments="{NOTIFICATION_PROTOCOL}://notification/postpone" activationType="protocol" /></actions></toast>"#,
            icon_uri(&self.icon_path()),
            escape_xml(APP_NAME),
            escape_xml(version)
        ));
    }

    /// Asks bcknd for the latest version. Asked by hand ("Buscar actualizaciones" of the tray), it also says when it is
    /// up to date, when that version was already notified or when it couldn't be checked.
    pub async fn check_for_updates(&self, manual: bool) {
        match update::available_version(self).await {
            Ok(Some(latest)) => {
                if manual && self.available_version().as_deref() == Some(latest.as_str()) {
                    self.show_update_notification(&latest);
                } else {
                    self.notify_update(latest);
                }
            }
            Ok(None) if manual => winsys::notify_text(
                &self.icon_path(),
                &format!("{APP_NAME} está actualizado"),
                &format!("Ya está instalada la última versión (v{}).", self.version),
            ),
            Ok(None) => {}
            Err(e) => {
                tracing::warn!("No se pudo comprobar si existe una actualización: {e}");
                if manual {
                    winsys::notify_text(
                        &self.icon_path(),
                        "No se pudo comprobar la versión",
                        &e.to_string(),
                    );
                }
            }
        }
    }

    /// Runs the installer the server downloaded (only that one: %TEMP%\Wavyn-APP-update.exe) silently and closes the
    /// app: the installer opens it again when it ends (--force-run), and the /update page that started it reloads.
    pub fn run_installer(self: &Arc<Self>, path: &Path) -> anyhow::Result<()> {
        let expected_name = path
            .file_name()
            .is_some_and(|name| name.eq_ignore_ascii_case(INSTALLER_NAME));
        let in_temp = path
            .parent()
            .and_then(|p| p.canonicalize().ok())
            .is_some_and(|parent| {
                [
                    Some(std::env::temp_dir()),
                    std::env::var_os("TEMP").map(PathBuf::from),
                ]
                .into_iter()
                .flatten()
                .filter_map(|temp| temp.canonicalize().ok())
                .any(|temp| temp == parent)
            });
        if !expected_name || !in_temp || !path.is_file() {
            anyhow::bail!("Instalador no válido: {}", path.display());
        }
        tracing::info!("Ejecutando el instalador (silencioso): {}", path.display());
        if let Err(e) = std::fs::write(&self.paths.update_marker, now_ms().to_string()) {
            tracing::warn!("No se pudo guardar la marca de actualización: {e}");
        }
        // --updated: keeps the current installation folder (installer/wavyn.nsi)
        winsys::spawn_detached(path, &["/S", "--updated", "--force-run"])?;
        *self.available_version.lock().unwrap() = None;
        self.send_ui(UiEvent::UpdateTray);
        let app = self.clone();
        self.runtime.spawn(async move {
            tokio::time::sleep(Duration::from_millis(500)).await;
            app.shutdown();
        });
        Ok(())
    }

    // ── Tray actions ─────────────────────────────────────────────────────────────────────────────────────────────────

    /// The server restarts its services (the connections to Twitch, Kick, StreamElements...).
    pub fn menu_restart(self: &Arc<Self>) {
        self.runtime.spawn(async move {
            tracing::info!("Reiniciando la aplicación...");
            if let Err(e) = backend::restart().await {
                tracing::error!("Error reiniciando la aplicación: {e}");
            }
        });
    }

    pub fn menu_check_updates(self: &Arc<Self>) {
        let app = self.clone();
        self.runtime
            .spawn(async move { app.check_for_updates(true).await });
    }

    /// Closes the app: the server, and the tray thread removes the icon and ends the process.
    pub fn shutdown(&self) {
        if self.shutting_down.swap(true, Ordering::SeqCst) {
            return;
        }
        tracing::info!("Cerrando Wavyn - APP...");
        for task in self.tasks.lock().unwrap().drain(..) {
            task.abort();
        }
        backend::stop(self);
        let _ = std::fs::remove_file(&self.paths.launcher);
        if let Some(guard) = self.sentry.lock().unwrap().take() {
            guard.flush(Some(Duration::from_secs(2)));
        }
        self.send_ui(UiEvent::Quit);
    }
}
