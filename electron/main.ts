// electron/main.ts - TypeScript entry for Electron

import fs from "node:fs";
import { type ChildProcess, execFile, spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";

import packageJson from "../package.json";

import { AppConfig } from "../config/app";

import * as Sentry from "@sentry/node";

import { Menu, Notification, Tray, app, nativeImage, shell, type MenuItemConstructorOptions } from "electron";

interface OccupiedPort {
    port: number;
    /** `null` si el puerto está ocupado pero no se sabe por qué proceso. */
    pid: number | null;
}

const NOTIFICATION_PROTOCOL = "wavyn-app";
const TOAST_ACTIVATOR_CLSID = "{A54B9A78-2DB6-4B70-94EE-66DAFE5D0E71}";

const PORT = 5180;
const APP_URL = `http://localhost:${PORT}`;

const UPDATE_VERSION_URL = "https://bcknd.xtomanuel.dev/wavyn-app/version";
const UPDATE_PAGE_URL = `${APP_URL}/update`;

// Sentry del proceso de Electron: sus errores, también los no capturados. Solo en la app instalada ("production"): en
// desarrollo queda apagado, para que no lleguen los errores de lo que se está editando
if (AppConfig.sentry.dsn && app.isPackaged) {
    Sentry.init({
        dsn: AppConfig.sentry.dsn,
        release: AppConfig.sentry.release,
        environment: app.isPackaged ? "production" : "development",
        initialScope: { tags: { process: "electron" } }
    });
}

app.setName("Wavyn - APP");
app.setAppUserModelId("com.xtomanuel.wavyn-app");
app.setToastActivatorCLSID(TOAST_ACTIVATOR_CLSID);

/**
 * Registra el nombre y el icono de la app para su AppUserModelID. Sin esto,
 * Windows muestra "Electron" y su icono en las notificaciones cuando no hay un
 * acceso directo que lo declare (en desarrollo o sin instalador).
 */
function registerNotificationIdentity(): Promise<void> {
    if (process.platform !== "win32") {
        return Promise.resolve();
    }

    const key = "HKCU\\Software\\Classes\\AppUserModelId\\com.xtomanuel.wavyn-app";

    const values: Array<[string, string]> = [
        ["DisplayName", "Wavyn - APP"],
        ["IconUri", getNotificationIdentityIcon()]
    ];

    return Promise.all(
        values.map(
            ([name, data]) =>
                new Promise<void>(resolve => {
                    execFile(
                        "reg.exe",
                        ["add", key, "/v", name, "/t", "REG_SZ", "/d", data, "/f"],
                        { windowsHide: true },
                        error => {
                            if (error) {
                                console.warn(`⚠️ No se pudo registrar ${name} para las notificaciones:`, error.message);
                            }

                            resolve();
                        }
                    );
                })
        )
    ).then(() => undefined);
}

/**
 * Icono para la identidad de las notificaciones: el PNG de la app (/public) o,
 * si no está, el .ico.
 */
function getNotificationIdentityIcon(): string {
    const png = app.isPackaged
        ? path.join(process.resourcesPath, "public", "Wavyn-APP.png")
        : path.join(app.getAppPath(), "public", "Wavyn-APP.png");

    return fs.existsSync(png) ? png : getUpdateNotificationIcon();
}

if (process.platform === "win32") {
    // En desarrollo, asociamos el protocolo con Electron y el entry point. Empaquetada, el ejecutable ya es la aplicación:
    // process.argv[1] puede ser la propia URI de la notificación con la que se ha abierto.
    const isDefaultProtocolClient = app.isPackaged
        ? app.setAsDefaultProtocolClient(NOTIFICATION_PROTOCOL)
        : app.setAsDefaultProtocolClient(NOTIFICATION_PROTOCOL, process.execPath, [path.resolve(process.argv[1] ?? ".")]);

    console.log(`🔗 Protocolo ${NOTIFICATION_PROTOCOL} registrado: ${isDefaultProtocolClient}`);
}

if (process.platform === "win32") {
    Notification.handleActivation(details => {
        if (details.type === "click" && details.arguments) {
            handleNotificationProtocol(details.arguments);
            console.log("🖱️ Activación de notificación recibida.");
        }
    });
}

let lastNotifiedVersion: string | null = null;

let nextProcess: ChildProcess | null = null;
let serverProcess: ChildProcess | null = null;
let tray: Tray | null = null;

let shuttingDown = false;
/** Next.js responde: ya se puede comprobar si hay una página abierta (hasOpenPage). */
let nextReady = false;
let shutdownPromise: Promise<void> | null = null;

let updateSubscription: WebSocket | null = null;
let commandSocket: net.Socket | null = null;
let commandBuffer = "";

let portErrorNotification: Notification | null = null;
let retryingPortRecovery = false;
let pendingOccupiedPorts: OccupiedPort[] = [];
let portNotificationActionSelected = false;
let portNotificationClickTimer: ReturnType<typeof setTimeout> | null = null;

let updateNotificationActionSelected = false;

// Se escribe antes de ejecutar el instalador: la página que lo inició se recarga sola cuando la app vuelve a abrirse,
// así que ese arranque no abre otra pestaña del navegador (consumeUpdateMarker).
const UPDATE_MARKER_MAX_AGE_MS = 15 * 60_000;

function getUpdateMarkerPath(): string {
    return path.join(app.getPath("userData"), "update-in-progress");
}

/**
 * Si este arranque viene justo después de una actualización instalada desde la página (installDownloadedUpdate), borrando
 * la marca. Una marca antigua (una instalación que falló y la app se abrió a mano después) no cuenta.
 */
function consumeUpdateMarker(): boolean {
    try {
        const markerPath = getUpdateMarkerPath();
        const startedAt = Number(fs.readFileSync(markerPath, "utf8"));

        fs.rmSync(markerPath, { force: true });

        return Date.now() - startedAt < UPDATE_MARKER_MAX_AGE_MS;
    } catch {
        return false;
    }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
    console.log("ℹ️ Wavyn ya está ejecutándose. Cerrando instancia duplicada.");
    app.quit();
} else {
    app.on("second-instance", (_event, argv) => {
        console.log("📨 Argumentos recibidos de una segunda instancia.");

        // Sin una acción de notificación es el acceso directo abierto otra vez: se abre la aplicación si no lo está ya.
        // Solo con Next.js en marcha (no mientras arranca ni con los puertos ocupados).
        if (!handleProtocolArguments(argv) && nextReady && !shuttingDown) {
            void openUnlessAlreadyOpen();
        }
    });
}

/**
 * Procesa las acciones recibidas mediante el protocolo personalizado.
 */

function handleNotificationProtocol(uri: string): void {
    let parsedUrl: globalThis.URL;

    try {
        parsedUrl = new globalThis.URL(uri);
    } catch (error) {
        console.error("❌ URI de notificación no válida:", uri, error);
        return;
    }

    if (parsedUrl.protocol !== `${NOTIFICATION_PROTOCOL}:`) return;
    if (parsedUrl.hostname !== "notification") return;

    if (portNotificationClickTimer) {
        clearTimeout(portNotificationClickTimer);
        portNotificationClickTimer = null;
    }

    const action = parsedUrl.pathname.replace(/^\/+/, "");

    switch (action) {
        case "update":
            updateNotificationActionSelected = true;

            console.log("🖱️ Actualizar seleccionado. Abriendo la página...");
            void shell.openExternal(UPDATE_PAGE_URL).catch(error => {
                console.error("❌ No se pudo abrir la página de actualización:", error);
            });
            break;

        case "postpone":
            updateNotificationActionSelected = true;

            console.log("⏰ Actualización pospuesta.");
            break;

        case "open":
            void shell.openExternal(APP_URL).catch(error => {
                console.error("❌ No se pudo abrir Wavyn - APP:", error);
            });
            break;

        case "port-retry": {
            portNotificationActionSelected = true;

            if (retryingPortRecovery || shuttingDown) {
                break;
            }

            retryingPortRecovery = true;
            const ports = [...pendingOccupiedPorts];

            void (async () => {
                try {
                    portErrorNotification?.close();

                    const pids = [...new Set(ports.map(({ pid }) => pid).filter((pid): pid is number => pid !== null))];

                    for (const pid of pids) {
                        try {
                            await killProcessTree(pid, `proceso del puerto (PID ${pid})`);
                        } catch (error) {
                            // Puede que ya se haya cerrado; después se vuelven a comprobar los puertos.
                            console.warn(`⚠️ No se pudo cerrar el PID ${pid}:`, error);
                        }
                    }

                    await delay(750);

                    const remainingPorts = await getOccupiedPorts();

                    if (remainingPorts.length > 0) {
                        showPortErrorNotification(remainingPorts);
                        return;
                    }

                    await restartServicesAfterPortRecovery();
                } catch (error) {
                    console.error("❌ Error al liberar los puertos:", error);
                    showPortErrorNotification(await getOccupiedPorts());
                } finally {
                    retryingPortRecovery = false;
                }
            })();

            pendingOccupiedPorts = [];

            break;
        }

        case "app-quit":
            portNotificationActionSelected = true;

            console.log("🛑 El usuario ha cerrado Wavyn desde la notificación.");
            pendingOccupiedPorts = [];
            app.quit();
            break;

        default:
            console.warn(`⚠️ Acción de notificación desconocida: ${action}`);
    }
}

/**
 * Busca una URI del protocolo personalizado en los argumentos.
 */
function handleProtocolArguments(argv: string[]): boolean {
    const protocolPrefix = `${NOTIFICATION_PROTOCOL}://notification/`;

    const notificationUri = argv.find(argument => argument.toLowerCase().startsWith(protocolPrefix));

    if (notificationUri) {
        handleNotificationProtocol(notificationUri);
    }

    return Boolean(notificationUri);
}

/**
 * Si ya hay una página de la aplicación abierta en el navegador (server/services/OpenPagesService.ts): por ejemplo la que
 * se quedó abierta al reiniciar o actualizar la aplicación, que se recarga sola. Entonces no se abre otra ventana.
 */
async function hasOpenPage(): Promise<boolean> {
    try {
        const response = await fetch(`${APP_URL}/api/app-presence`, { cache: "no-store" });
        const data = (await response.json()) as { openPages?: number };

        return (data.openPages ?? 0) > 0;
    } catch (error) {
        console.warn("⚠️ No se pudo comprobar si Wavyn - APP ya está abierta:", error);

        return false;
    }
}

/**
 * Al arrancar: abre la aplicación en el navegador, salvo que ya haya una página abierta.
 */
async function openBrowserOnStart(): Promise<void> {
    if (await hasOpenPage()) {
        console.log("ℹ️ Wavyn - APP ya está abierta en el navegador. No se abre otra ventana.");

        return;
    }

    await shell.openExternal(APP_URL);

    console.log("🌐 Navegador abierto.");
}

/**
 * Al volver a abrir la aplicación mientras se ejecuta (su acceso directo): la abre en el navegador, salvo que ya haya una
 * página abierta. Entonces lo avisa, con un botón para abrir otra ventana igualmente.
 */
async function openUnlessAlreadyOpen(): Promise<void> {
    if (!(await hasOpenPage())) {
        await shell.openExternal(APP_URL);

        return;
    }

    console.log("ℹ️ Wavyn - APP ya está abierta en el navegador. No se abre otra ventana.");

    showAlreadyOpenNotification();
}

function showAlreadyOpenNotification(): void {
    if (!Notification.isSupported()) {
        return;
    }

    const escapeXml = (value: string): string =>
        value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

    const iconUri = escapeXml(new URL(`file:///${getUpdateNotificationIcon().replace(/\\/g, "/")}`).href);
    const openUri = `${NOTIFICATION_PROTOCOL}://notification/open`;

    const notification = new Notification({
        toastXml: `
            <toast duration="short" launch="${openUri}" activationType="protocol">
                <visual>
                    <binding template="ToastGeneric">
                        <image
                            placement="appLogoOverride"
                            src="${iconUri}" />
                        <text>Wavyn - APP ya está abierta</text>
                        <text>Ya hay una ventana de Wavyn - APP abierta en el navegador.</text>
                    </binding>
                </visual>
                <actions>
                    <action
                        content="Abrir otra ventana"
                        arguments="${openUri}"
                        activationType="protocol" />
                </actions>
            </toast>
        `
    });

    notification.on("failed", (_event, error) => {
        console.error("❌ Error mostrando la notificación de Wavyn - APP abierta:", error);
    });

    notification.show();
}

/**
 * Espera el tiempo indicado antes de continuar.
 */
function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Muestra una notificación de error de puertos con las acciones
 * Reintentar y Cerrar.
 */
function showPortErrorNotification(ports: OccupiedPort[]): void {
    if (!Notification.isSupported()) {
        console.error("❌ Las notificaciones de Windows no están disponibles.");
        return;
    }

    if (!ports.length) {
        return;
    }

    const details = ports.map(({ port, pid }) => `Puerto ${port}: ${pid === null ? "proceso desconocido" : `PID ${pid}`}`).join("\n");

    portErrorNotification?.close();

    const escapeXml = (value: string): string =>
        value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

    const safePorts = escapeXml(ports.map(({ port }) => port).join(", "));
    const iconPath = getUpdateNotificationIcon();

    // Convierte la ruta local a una URI file:// válida para el XML.
    const iconUri = new URL(`file:///${iconPath.replace(/\\/g, "/")}`).href;
    const safeIconUri = escapeXml(iconUri);

    pendingOccupiedPorts = [...ports];
    portNotificationActionSelected = false;

    const notification = new Notification({
        toastXml: `
            <toast  scenario="reminder">
                <visual>    
                    <binding template="ToastGeneric">
                        <image
                            placement="appLogoOverride"
                            src="${safeIconUri}" />
                        <text>Wavyn - APP no puede iniciarse</text>
                        <text>Hay puertos ocupados: ${safePorts}.</text>
                    </binding>
                </visual>
                <actions>
                    <action
                        content="Reintentar"
                        arguments="${NOTIFICATION_PROTOCOL}://notification/port-retry"
                        activationType="protocol" />
                    <action
                        content="Cerrar"
                        arguments="${NOTIFICATION_PROTOCOL}://notification/app-quit"
                        activationType="protocol" />
                </actions>
            </toast>
        `,
        timeoutType: "never",
        silent: false
    });

    portErrorNotification = notification;

    notification.on("failed", (_event, error) => {
        console.error("❌ Error mostrando la notificación de puertos:", error);
    });

    notification.on("click", () => {
        if (retryingPortRecovery || shuttingDown || pendingOccupiedPorts.length === 0) {
            return;
        }

        if (portNotificationClickTimer) {
            clearTimeout(portNotificationClickTimer);
        }

        portNotificationClickTimer = setTimeout(() => {
            portNotificationClickTimer = null;

            if (retryingPortRecovery || shuttingDown || portNotificationActionSelected || pendingOccupiedPorts.length === 0) {
                return;
            }

            showPortErrorNotification([...pendingOccupiedPorts]);
        }, 750);
    });

    notification.on("close", () => {
        if (portErrorNotification === notification) {
            portErrorNotification = null;
        }

        if (portNotificationActionSelected || retryingPortRecovery) {
            return;
        }

        // Al pulsar Reintentar o Cerrar, Windows cierra la notificación antes de
        // enviar la acción por el protocolo: se espera un momento antes de cerrar
        // Wavyn para no confundirlo con descartar el aviso.
        setTimeout(() => {
            if (portNotificationActionSelected || retryingPortRecovery || portErrorNotification) {
                return;
            }

            pendingOccupiedPorts = [];

            console.log("🛑 Notificación de puertos cerrada. Cerrando Wavyn.");

            app.quit();
        }, 2000);
    });

    notification.show();

    console.error(`❌ Puertos ocupados:\n${details}`);
}

async function restartServicesAfterPortRecovery(): Promise<void> {
    if (shuttingDown) {
        return;
    }

    startServer();
    startNext();

    await waitForNext();

    if (shuttingDown) {
        return;
    }

    console.log(`🌐 Next.js disponible en ${APP_URL}`);

    nextReady = true;

    createTray();
    connectCommandServer();

    const configuration = await requestConfiguration();

    applyAutoStartSetting(configuration.autoStart);

    if (!consumeUpdateMarker() && configuration.autoOpenBrowser) {
        await openBrowserOnStart();
    }

    await checkForUpdates();
    connectUpdateSubscription();

    console.log("🛡️ Wavyn - APP recuperada correctamente.");
}

/**
 * Puertos TCP de Wavyn - APP: Next.js, WebSocket y Command Server.
 */
const APP_PORTS = [5180, 5181, 5182];

/**
 * Comprueba si se puede escuchar en un puerto (en IPv4 e IPv6).
 *
 * Es la comprobación fiable: en algunas versiones de Windows los sockets en escucha
 * no tienen estado en Get-NetTCPConnection y `-State Listen` no los devuelve.
 */
async function isPortInUse(port: number): Promise<boolean> {
    for (const host of ["127.0.0.1", "::"]) {
        const inUse = await new Promise<boolean>(resolve => {
            const server = net.createServer();

            server.once("error", (error: NodeJS.ErrnoException) => {
                // Sin IPv6 en el equipo no se puede comprobar ese host: no cuenta como ocupado.
                resolve(error.code === "EADDRINUSE" || error.code === "EACCES");
            });

            server.listen({ port, host, exclusive: true }, () => {
                server.close(() => resolve(false));
            });
        });

        if (inUse) {
            return true;
        }
    }

    return false;
}

/**
 * Procesos que están escuchando en cada puerto (PID > 0). Un socket en escucha
 * es el que no tiene puerto remoto; no se filtra por estado (ver `isPortInUse`).
 */
async function getListeningProcesses(ports: number[]): Promise<Map<number, Set<number>>> {
    const command = [
        `$ports = @(${ports.join(", ")});`,
        "Get-NetTCPConnection -ErrorAction SilentlyContinue |",
        "Where-Object { ($ports -contains $_.LocalPort) -and ($_.RemotePort -eq 0) -and ($_.OwningProcess -gt 0) } |",
        "Select-Object LocalPort, OwningProcess | ConvertTo-Json -Compress"
    ].join(" ");

    const output = await new Promise<string>(resolve => {
        execFile(
            "powershell.exe",
            ["-NoProfile", "-NonInteractive", "-Command", command],
            {
                windowsHide: true,
                timeout: 10_000,
                maxBuffer: 1024 * 1024,
                encoding: "utf8"
            },
            (error, stdout, stderr) => {
                if (error) {
                    // Sin PID se sigue avisando del puerto ocupado.
                    console.warn(`⚠️ No se pudieron obtener los procesos de los puertos: ${stderr.trim() || error.message}`);
                    resolve("");
                    return;
                }

                resolve(stdout.trim());
            }
        );
    });

    const result = new Map<number, Set<number>>();

    if (!output) {
        return result;
    }

    const parsed = JSON.parse(output) as { LocalPort: number; OwningProcess: number } | Array<{ LocalPort: number; OwningProcess: number }>;

    for (const entry of Array.isArray(parsed) ? parsed : [parsed]) {
        const port = Number(entry.LocalPort);
        const pid = Number(entry.OwningProcess);

        if (!Number.isInteger(pid) || pid <= 0) {
            continue;
        }

        const pids = result.get(port) ?? new Set<number>();
        pids.add(pid);
        result.set(port, pids);
    }

    return result;
}

/**
 * Obtiene los puertos de Wavyn - APP que están ocupados y, si se conocen,
 * los procesos que los usan (`pid: null` si no se ha podido averiguar).
 */
async function getOccupiedPorts(): Promise<OccupiedPort[]> {
    if (process.platform !== "win32") {
        throw new Error("La comprobación de puertos solo está implementada para Windows.");
    }

    const occupiedPorts: number[] = [];

    for (const port of APP_PORTS) {
        if (await isPortInUse(port)) {
            occupiedPorts.push(port);
        }
    }

    if (occupiedPorts.length === 0) {
        return [];
    }

    const processes = await getListeningProcesses(occupiedPorts);

    return occupiedPorts.flatMap((port): OccupiedPort[] => {
        const pids = [...(processes.get(port) ?? [])];

        return pids.length > 0 ? pids.map(pid => ({ port, pid })) : [{ port, pid: null }];
    });
}

function connectCommandServer() {
    if (shuttingDown) {
        return;
    }

    if (commandSocket && !commandSocket.destroyed) {
        return;
    }

    console.log("📡 Conectando con Command Server...");

    const socket = net.createConnection(
        {
            host: "127.0.0.1",
            port: 5182
        },
        () => {
            console.log("✅ Conectado con Command Server.");

            socket.write(
                JSON.stringify({
                    type: "electron.connect"
                }) + "\n"
            );
        }
    );

    commandSocket = socket;

    socket.setEncoding("utf8");

    socket.on("data", data => {
        commandBuffer += data;

        let newlineIndex = commandBuffer.indexOf("\n");

        while (newlineIndex !== -1) {
            const line = commandBuffer.slice(0, newlineIndex).trim();

            commandBuffer = commandBuffer.slice(newlineIndex + 1);

            if (line) {
                try {
                    const message = JSON.parse(line) as {
                        type?: string;
                        data?: unknown;
                        success?: boolean;
                    };

                    /*
                     * El servidor responde al handshake.
                     */
                    if (message.type === "electron.connected") {
                        console.log("🤝 Handshake con Command Server completado.");

                        newlineIndex = commandBuffer.indexOf("\n");

                        continue;
                    }

                    /*
                     * Comando enviado desde el backend.
                     */
                    void handleServerCommand(message);
                } catch (error) {
                    console.error("❌ Error procesando mensaje del Command Server:", error);
                }
            }

            newlineIndex = commandBuffer.indexOf("\n");
        }
    });

    socket.on("error", error => {
        if (shuttingDown) {
            return;
        }

        console.error("❌ Error en conexión con Command Server:", error);
    });

    socket.on("close", () => {
        if (commandSocket === socket) {
            commandSocket = null;
        }

        commandBuffer = "";

        if (shuttingDown) {
            return;
        }

        console.log("🔌 Conexión con Command Server cerrada. Reintentando...");

        setTimeout(() => {
            connectCommandServer();
        }, 2000);
    });
}

async function handleServerCommand(command: { type?: string; data?: unknown }) {
    if (command.type === "application.settings.update") {
        const data = command.data as { autoStart?: boolean } | undefined;

        if (typeof data?.autoStart === "boolean") {
            applyAutoStartSetting(data.autoStart);
        }

        return;
    }

    if (command.type !== "application.update.install") {
        return;
    }

    const data = command.data as {
        installerPath?: string;
    };

    if (!data?.installerPath) {
        console.error("❌ Comando de instalación sin installerPath.");

        return;
    }

    console.log(`📦 Instalador recibido: ${data.installerPath}`);

    try {
        await installDownloadedUpdate(data.installerPath);

        // La actualización ya ha sido gestionada.
        lastNotifiedVersion = null;
        setTrayUpdateIndicator(false);
        updateTrayTooltip();
        updateTrayMenu();
    } catch (error) {
        console.error("❌ Error ejecutando actualización:", error);
    }
}

function applyAutoStartSetting(enabled: boolean) {
    if (process.platform !== "win32") {
        return;
    }

    app.setLoginItemSettings({
        openAtLogin: enabled
    });

    console.log(`⚙️ Inicio con Windows ${enabled ? "activado" : "desactivado"}.`);
}

/**
 * Ejecuta el instalador descargado sin ventanas (/S) y vuelve a abrir la aplicación al terminar (--force-run). La página
 * /update que lo inició muestra el progreso y se recarga sola, así que ese arranque no abre otra pestaña
 * (consumeUpdateMarker).
 */
async function installDownloadedUpdate(installerPath: string): Promise<void> {
    if (!fs.existsSync(installerPath)) {
        throw new Error(`No existe el instalador: ${installerPath}`);
    }

    console.log(`🚀 Ejecutando instalador (silencioso): ${installerPath}`);

    try {
        fs.writeFileSync(getUpdateMarkerPath(), String(Date.now()));
    } catch (error) {
        console.error("⚠️ No se pudo guardar la marca de actualización:", error);
    }

    // --updated: mantiene la carpeta de instalación actual (build/installer.nsh).
    spawn(installerPath, ["/S", "--updated", "--force-run"], {
        detached: true,
        stdio: "ignore",
        windowsHide: true
    }).unref();

    console.log("✅ Instalador iniciado.");

    await shutdown();
}

function connectUpdateSubscription() {
    if (shuttingDown) {
        return;
    }

    if (updateSubscription) {
        console.log("ℹ️ Ya existe una suscripción de actualizaciones.");

        return;
    }

    const url = "wss://redis.xtomanuel.dev/?mode=sub&channel=wavyn-app:update";

    console.log(`📡 Conectando al canal de actualizaciones: ${url}`);

    const websocket = new WebSocket(url);

    updateSubscription = websocket;

    websocket.onopen = () => {
        console.log("✅ WebSocket conectado a redis.xtomanuel.dev.");
        console.log("✅ Suscrito a wavyn-app:update.");
    };

    websocket.onmessage = event => {
        try {
            const rawData = event.data;

            const data =
                typeof rawData === "string" ? rawData : Buffer.isBuffer(rawData) ? rawData.toString("utf8") : String(rawData);

            console.log("📨 Mensaje recibido de redis.xtomanuel.dev:");
            console.log(data);

            if (!data.trim()) {
                console.warn("⚠️ WebSocket recibió un mensaje vacío.");

                return;
            }

            const payload = JSON.parse(data) as {
                channel?: string;
                message?: unknown;
            };

            console.log("📨 Payload WebSocket:", payload);

            if (payload.channel !== "wavyn-app:update") {
                console.log(`ℹ️ Mensaje ignorado: canal recibido="${payload.channel}", esperado="wavyn-app:update".`);

                return;
            }

            if (payload.message === undefined || payload.message === null) {
                console.warn("⚠️ Evento sin propiedad message.");

                return;
            }

            let message: {
                type?: string;
                version?: string;
                fileName?: string;
                timestamp?: number;
            };

            /*
             * Dependiendo de cómo publique redis.xtomanuel.dev,
             * message puede llegar como JSON serializado o como
             * un objeto ya parseado.
             */
            if (typeof payload.message === "string") {
                message = JSON.parse(payload.message);
            } else {
                message = payload.message as typeof message;
            }

            console.log("📦 Evento de actualización:", message);

            if (message.type !== "update.available") {
                console.log(`ℹ️ Evento ignorado: type="${message.type}".`);

                return;
            }

            if (!message.version) {
                console.warn("⚠️ Evento update.available sin versión.");

                return;
            }

            console.log(`🆕 Nueva versión anunciada por WebSocket: v${message.version}`);

            const localVersion = packageJson.version;

            if (!isRemoteVersionHigher(localVersion, message.version)) {
                console.log(`ℹ️ v${message.version} no es superior a v${localVersion}.`);

                return;
            }

            if (lastNotifiedVersion === message.version) {
                console.log(`ℹ️ La versión v${message.version} ya ha sido notificada.`);

                return;
            }

            lastNotifiedVersion = message.version;

            setTrayUpdateIndicator(true);
            updateTrayTooltip();
            updateTrayMenu();

            console.log(`🔔 Mostrando notificación de actualización v${message.version}.`);

            showUpdateNotification(message.version);
        } catch (error) {
            console.error("❌ Error procesando mensaje del WebSocket de actualizaciones:", error);
        }
    };

    websocket.onerror = event => {
        console.error("❌ Error en WebSocket de actualizaciones:", event);
    };

    websocket.onclose = event => {
        updateSubscription = null;

        console.warn(`⚠️ WebSocket de actualizaciones cerrado. code=${event.code}, reason="${event.reason}"`);

        if (shuttingDown) {
            return;
        }

        console.log("🔄 Reintentando conexión en 5 segundos...");

        setTimeout(() => {
            if (!shuttingDown && !updateSubscription) {
                connectUpdateSubscription();
            }
        }, 5_000);
    };
}

/**
 * Obtiene el ejecutable de Node utilizado por la aplicación.
 */
function getNodeExecutable(): string {
    if (app.isPackaged) {
        return path.join(process.resourcesPath, "node.exe");
    }

    return process.env.npm_node_execpath ?? "node";
}

const nodeExecutable = getNodeExecutable();

console.log(`🟢 Node runtime: ${nodeExecutable}`);

if (app.isPackaged && !fs.existsSync(nodeExecutable)) {
    console.error(`❌ No se encontró el runtime de Node incluido: ${nodeExecutable}`);
}

/**
 * Compara versiones semánticas simples: x.y.z
 */
function parseVersion(version: string): number[] | null {
    const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(version.trim());

    if (!match) {
        return null;
    }

    return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Comprueba si la versión remota es superior a la local.
 */
function isRemoteVersionHigher(localVersion: string, remoteVersion: string): boolean {
    const local = parseVersion(localVersion);
    const remote = parseVersion(remoteVersion);

    if (!local || !remote) {
        return false;
    }

    for (let index = 0; index < 3; index++) {
        if (remote[index] > local[index]) {
            return true;
        }

        if (remote[index] < local[index]) {
            return false;
        }
    }

    return false;
}

/**
 * Comprueba si existe una nueva versión. Pedida a mano (`manual`, "Buscar actualizaciones" del menú), avisa también
 * si ya está al día, si esa versión ya se había notificado o si no se pudo comprobar.
 */
async function checkForUpdates(manual = false) {
    try {
        console.log("🔎 Comprobando actualizaciones...");

        const response = await fetch(UPDATE_VERSION_URL, {
            headers: {
                Accept: "application/json",
                "User-Agent": "Wavyn-APP"
            }
        });

        if (!response.ok) {
            throw new Error(`Backend respondió HTTP ${response.status}`);
        }

        const data = (await response.json()) as {
            version?: unknown;
        };

        if (typeof data.version !== "string" || !data.version.trim()) {
            throw new Error("El backend no devolvió una versión válida.");
        }

        const localVersion = packageJson.version;
        const remoteVersion = data.version;

        console.log(`📦 Versión local: v${localVersion}`);
        console.log(`🌐 Versión remota: v${remoteVersion}`);

        if (!isRemoteVersionHigher(localVersion, remoteVersion)) {
            console.log("✅ Wavyn APP está actualizado.");

            if (manual) {
                showUpdateCheckNotification("Wavyn - APP está actualizado", `Ya está instalada la última versión (v${localVersion}).`);
            }

            return;
        }

        if (lastNotifiedVersion === remoteVersion) {
            console.log(`ℹ️ La versión v${remoteVersion} ya ha sido notificada.`);

            if (manual) {
                showUpdateNotification(remoteVersion);
            }

            return;
        }

        lastNotifiedVersion = remoteVersion;

        setTrayUpdateIndicator(true);
        updateTrayTooltip();

        console.log(`🆕 Nueva versión disponible: v${remoteVersion}`);

        updateTrayMenu();

        showUpdateNotification(remoteVersion);
    } catch (error) {
        console.warn("⚠️ No se pudo comprobar si existe una actualización:", error);

        if (manual) {
            showUpdateCheckNotification(
                "No se pudo comprobar la versión",
                error instanceof Error ? error.message : String(error)
            );
        }
    }
}

/**
 * Notificación sencilla con el resultado de "Buscar actualizaciones" cuando no hay una versión nueva.
 */
function showUpdateCheckNotification(title: string, body: string): void {
    if (!Notification.isSupported()) {
        console.warn("⚠️ Las notificaciones de escritorio no están disponibles.");
        return;
    }

    const notification = new Notification({
        title,
        body,
        icon: getUpdateNotificationIcon(),
        silent: true
    });

    notification.on("failed", (_event, error) => {
        console.error("❌ Error mostrando la notificación:", error);
    });

    notification.show();
}

/**
 * Muestra una notificación de actualización con imagen y dos acciones XML.
 * La notificación desaparecerá automáticamente tras 10 segundos.
 */
function showUpdateNotification(remoteVersion: string): void {
    if (!Notification.isSupported()) {
        console.warn("⚠️ Las notificaciones de escritorio no están disponibles.");
        return;
    }

    console.log(`🔔 Creando notificación para v${remoteVersion}...`);

    const escapeXml = (value: string): string =>
        value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

    const safeVersion = escapeXml(remoteVersion);
    const iconPath = getUpdateNotificationIcon();

    if (!fs.existsSync(iconPath)) {
        console.warn(`⚠️ No se encontró el icono de la notificación: ${iconPath}`);
    }

    // Convierte la ruta local a una URI file:// válida para el XML.
    const iconUri = new URL(`file:///${iconPath.replace(/\\/g, "/")}`).href;
    const safeIconUri = escapeXml(iconUri);

    // activationType="protocol" también en el toast: al hacer clic en la notificación se abre la misma URI que el botón,
    // igual que las acciones (con la activación por defecto el clic no llegaba a abrir la página).
    const notification = new Notification({
        toastXml: `
            <toast duration="short" launch="${NOTIFICATION_PROTOCOL}://notification/update" activationType="protocol">
                <visual>
                    <binding template="ToastGeneric">
                        <image
                            placement="appLogoOverride"
                            src="${safeIconUri}" />
                        <text>Nueva versión de Wavyn - APP</text>
                        <text>La versión v${safeVersion} ya está disponible.</text>
                    </binding>
                </visual>
                <actions>
                    <action
                        content="Ver actualización"
                        arguments="${NOTIFICATION_PROTOCOL}://notification/update"
                        activationType="protocol" />
                    <action
                        content="Más tarde"
                        arguments="${NOTIFICATION_PROTOCOL}://notification/postpone"
                        activationType="protocol" />
                </actions>
            </toast>
        `,
        silent: false
    });

    notification.on("failed", (_event, error) => {
        console.error("❌ Error mostrando la notificación de actualización:", error);
    });

    notification.show();
}

function updateTrayTooltip() {
    if (!tray) {
        return;
    }

    tray.setToolTip(lastNotifiedVersion ? `Wavyn - APP · Actualización disponible` : "Wavyn - APP");
}

/**
 * Cambia el icono del área de notificación para indicar
 * que existe una actualización disponible.
 */
function setTrayUpdateIndicator(enabled: boolean) {
    if (!tray) {
        return;
    }

    const iconsPath = app.isPackaged ? path.join(process.resourcesPath, "icons") : path.join(app.getAppPath(), "icons");

    const iconName = enabled ? "Wavyn-APP-update.ico" : "Wavyn-APP.ico";

    const iconPath = path.join(iconsPath, iconName);

    if (!fs.existsSync(iconPath)) {
        console.warn(`⚠️ No se encontró el icono del Tray: ${iconPath}`);
        return;
    }

    tray.setImage(nativeImage.createFromPath(iconPath));

    if (enabled) {
        console.log("🔵 Indicador de actualización activado en el Tray.");
    } else {
        console.log("⚪ Indicador de actualización eliminado del Tray.");
    }
}

/**
 * Obtiene el icono utilizado para las notificaciones.
 */
function getUpdateNotificationIcon(): string {
    if (app.isPackaged) {
        return path.join(process.resourcesPath, "icons", "Wavyn-APP.ico");
    }

    return path.join(app.getAppPath(), "icons", "Wavyn-APP.ico");
}

/**
 * Inicia el backend.
 */
function startServer() {
    console.log("🚀 Iniciando backend...");

    if (app.isPackaged) {
        const serverPath = path.join(process.resourcesPath, "server", "index.js");

        console.log(`📦 Backend producción: ${serverPath}`);

        serverProcess = spawn(nodeExecutable, [serverPath], {
            stdio: "inherit",
            cwd: path.dirname(serverPath),
            windowsHide: true
        });
    } else {
        const tsxCli = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");

        console.log("🛠️ Backend desarrollo...");

        serverProcess = spawn(nodeExecutable, [tsxCli, "watch", "server/index.ts"], {
            stdio: "inherit",
            cwd: process.cwd(),
            windowsHide: true
        });
    }

    const currentProcess = serverProcess;

    currentProcess.on("error", error => {
        console.error("❌ Error iniciando backend:", error);
    });

    currentProcess.on("exit", (code, signal) => {
        console.log(`[Electron] Backend finalizó (code=${code}, signal=${signal})`);

        if (serverProcess === currentProcess) {
            serverProcess = null;
        }

        if (!shuttingDown) {
            void shutdown();
        }
    });
}

/**
 * Inicia Next.js.
 */
function startNext() {
    const nextRoot = app.isPackaged ? path.join(process.resourcesPath, "next") : path.join(process.cwd(), "dist", "next");

    const nextServer = path.join(nextRoot, "server.js");

    console.log("🚀 Iniciando Next.js (producción)...");

    console.log(`📂 Next.js: ${nextServer}`);

    nextProcess = spawn(nodeExecutable, [nextServer], {
        stdio: "inherit",
        cwd: nextRoot,
        env: {
            ...process.env,
            PORT: String(PORT)
        },
        windowsHide: true
    });

    const currentProcess = nextProcess;

    currentProcess.on("error", error => {
        console.error("❌ Error iniciando Next.js:", error);
    });

    currentProcess.on("exit", (code, signal) => {
        console.log(`[Electron] Next finalizó (code=${code}, signal=${signal})`);

        if (nextProcess === currentProcess) {
            nextProcess = null;
        }

        if (!shuttingDown) {
            void shutdown();
        }
    });
}

/**
 * Espera a que Next.js esté disponible.
 */
function waitForNext(): Promise<void> {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error("Next.js no inició a tiempo."));
        }, 30_000);

        const check = () => {
            if (shuttingDown) {
                clearTimeout(timeout);

                return;
            }

            const request = http.get(APP_URL, response => {
                response.resume();

                clearTimeout(timeout);

                console.log(`✅ Next.js responde en ${APP_URL}`);

                resolve();
            });

            request.on("error", () => {
                if (shuttingDown) {
                    clearTimeout(timeout);

                    return;
                }

                setTimeout(check, 250);
            });

            request.setTimeout(1_000, () => {
                request.destroy();
            });
        };

        check();
    });
}

/**
 * Crea el icono y menú de la bandeja.
 */
function createTray() {
    const iconsPath = app.isPackaged ? path.join(process.resourcesPath, "icons") : path.join(app.getAppPath(), "icons");

    const iconPath = path.join(iconsPath, "Wavyn-APP.ico");

    tray = new Tray(iconPath);

    tray.setToolTip("Wavyn - APP");

    updateTrayMenu();

    tray.on("double-click", () => {
        void shell.openExternal(APP_URL);
    });

    console.log("🔔 Tray iniciado.");
}

function updateTrayMenu() {
    if (!tray) {
        return;
    }

    const iconsPath = app.isPackaged ? path.join(process.resourcesPath, "icons") : path.join(app.getAppPath(), "icons");

    const menuIcon = (name: string) =>
        nativeImage.createFromPath(path.join(iconsPath, name)).resize({
            width: 16,
            height: 16
        });

    const updateMenuItem = lastNotifiedVersion
        ? {
              label: `Actualizar a v${lastNotifiedVersion}`,
              icon: menuIcon("rotate-cw-clock.png"),
              click: () => {
                  void shell.openExternal(UPDATE_PAGE_URL);
              }
          }
        : null;

    const separator: MenuItemConstructorOptions = {
        type: "separator"
    };

    const contextMenu = Menu.buildFromTemplate([
        {
            label: "Wavyn - APP",
            enabled: false,
            icon: menuIcon("Wavyn-APP.ico"),
            type: "header"
        },

        ...(updateMenuItem ? [separator, updateMenuItem, separator] : [separator]),

        {
            label: "Abrir Wavyn - APP",
            icon: menuIcon("external-link.png"),
            click: () => {
                void shell.openExternal(APP_URL);
            }
        },

        {
            label: "Reiniciar aplicación",
            icon: menuIcon("rotate-ccw.png"),
            click: () => {
                void requestRestart();
            }
        },

        {
            label: "Buscar actualizaciones",
            icon: menuIcon("refresh-cw.png"),
            click: () => {
                void checkForUpdates(true);
            }
        },

        separator,

        {
            label: `Versión ${packageJson.version}`,
            enabled: false,
            icon: menuIcon("info.png")
        },

        separator,

        {
            label: "Salir",
            role: "quit",
            icon: menuIcon("x.png")
        }
    ]);

    tray.setContextMenu(contextMenu);
}

/**
 * Solicita al backend el reinicio de la aplicación.
 */
function requestRestart() {
    return new Promise<void>(resolve => {
        const client = net.createConnection(
            {
                host: "127.0.0.1",
                port: 5182
            },
            () => {
                client.write(
                    JSON.stringify({
                        type: "application.restart"
                    }) + "\n"
                );
            }
        );

        client.setEncoding("utf8");

        client.on("data", data => {
            console.log(`[Electron] Respuesta restart: ${data.toString().trim()}`);

            client.end();
        });

        client.on("close", () => {
            resolve();
        });

        client.on("error", error => {
            console.error("[Electron] Error solicitando restart:", error);

            resolve();
        });
    });
}

/**
 * Obtiene la configuración del backend.
 */
function requestConfiguration() {
    return new Promise<{
        autoStart: boolean;
        autoOpenBrowser: boolean;
    }>((resolve, reject) => {
        const client = net.createConnection(
            {
                host: "127.0.0.1",
                port: 5182
            },
            () => {
                client.write(
                    JSON.stringify({
                        type: "application.configuration.get"
                    }) + "\n"
                );
            }
        );

        let response = "";

        client.setEncoding("utf8");

        client.on("data", data => {
            response += data;
        });

        client.on("end", () => {
            try {
                const result = JSON.parse(response);

                if (!result.success) {
                    reject(new Error(result.error ?? "No se pudo obtener la configuración."));

                    return;
                }

                resolve(result.result);
            } catch (error) {
                reject(error);
            }
        });

        client.on("error", error => {
            reject(error);
        });
    });
}

/**
 * Mata un proceso y todo su árbol de procesos.
 *
 * Acepta un ChildProcess o un PID numérico.
 * En Windows utiliza taskkill /T /F.
 */
function killProcessTree(target: ChildProcess | number | null, name: string): Promise<void> {
    const pid = typeof target === "number" ? target : target?.pid;

    if (!pid) {
        return Promise.resolve();
    }

    if (pid === process.pid) {
        return Promise.reject(new Error("No se puede finalizar el proceso principal de Wavyn."));
    }

    console.log(`🛑 Cerrando ${name} (PID ${pid})...`);

    if (process.platform === "win32") {
        return new Promise((resolve, reject) => {
            execFile(
                "taskkill.exe",
                ["/PID", String(pid), "/T", "/F"],
                {
                    windowsHide: true,
                    timeout: 15_000,
                    encoding: "utf8"
                },
                (error, stdout, stderr) => {
                    if (!error) {
                        console.log(`✅ ${name} y sus procesos hijos cerrados.`);
                        resolve();
                        return;
                    }

                    const output = `${stdout ?? ""}\n${stderr ?? ""}\n${error.message}`;

                    // El proceso puede haber terminado previamente.
                    if (
                        /no se encontr[oó]|no existe|no se est[aá] ejecutando|not found|no running instance|not running/i.test(
                            output
                        )
                    ) {
                        console.log(`ℹ️ ${name} ya había terminado.`);
                        resolve();
                        return;
                    }

                    reject(new Error(`No se pudo cerrar ${name} (PID ${pid}): ${output.trim()}`));
                }
            );
        });
    }

    if (typeof target === "number") {
        return Promise.reject(new Error("No se admite un PID numérico fuera de Windows."));
    }

    return new Promise(resolve => {
        if (!target || target.killed) {
            resolve();
            return;
        }

        target.once("exit", () => resolve());

        try {
            target.kill("SIGTERM");
        } catch (error) {
            console.error(`❌ No se pudo cerrar ${name}:`, error);
            resolve();
        }

        setTimeout(() => resolve(), 2_000);
    });
}

/**
 * Cierra completamente la aplicación.
 */
async function shutdown(): Promise<void> {
    if (shutdownPromise) {
        return shutdownPromise;
    }

    shutdownPromise = (async () => {
        shuttingDown = true;

        console.log("🛑 Cerrando launcher...");

        if (commandSocket && !commandSocket.destroyed) {
            commandSocket.destroy();
            commandSocket = null;
        }

        if (updateSubscription) {
            updateSubscription.close();
            updateSubscription = null;
        }

        if (serverProcess) {
            await killProcessTree(serverProcess, "backend");
            serverProcess = null;
        }

        if (nextProcess) {
            await killProcessTree(nextProcess, "Next.js");
            nextProcess = null;
        }

        if (tray) {
            tray.destroy();
            tray = null;
        }

        console.log("🛑 Cerrando proceso principal de Electron...");

        app.exit(0);
    })();

    return shutdownPromise;
}

/**
 * Inicio principal.
 */
async function start() {
    console.log("🚀 Iniciando launcher...");

    const occupied = await getOccupiedPorts();

    if (occupied.length > 0) {
        showPortErrorNotification(occupied);
        return;
    }

    startServer();
    startNext();

    await waitForNext();

    console.log(`🌐 Next.js disponible en ${APP_URL}`);

    nextReady = true;

    createTray();

    connectCommandServer();

    console.log("⚙️ Solicitando configuración...");

    const configuration = await requestConfiguration();

    applyAutoStartSetting(configuration.autoStart);

    console.log(`⚙️ Configuración: autoOpenBrowser=${configuration.autoOpenBrowser}`);

    if (consumeUpdateMarker()) {
        console.log("ℹ️ Arranque tras una actualización: la página abierta se recarga sola. No se abre otra pestaña.");
    } else if (configuration.autoOpenBrowser) {
        await openBrowserOnStart();
    }

    console.log("🔎 Comprobando actualizaciones...");

    await checkForUpdates();

    connectUpdateSubscription();

    console.log("🛡️ Launcher ejecutándose en segundo plano.");
}

/**
 * Electron listo.
 */

void app.whenReady().then(() => {
    if (!hasSingleInstanceLock) {
        return;
    }

    // Procesa el protocolo si Windows ha iniciado Wavyn con una URI. Si viene de
    // "Reintentar", no se ejecuta el reintento: el arranque normal ya comprueba
    // los puertos (ejecutar ambos arrancaba los servicios dos veces).
    const retryFromNotification = process.argv.some(argument => argument.toLowerCase().includes("://notification/port-retry"));

    if (!retryFromNotification) {
        handleProtocolArguments(process.argv);
    }

    void registerNotificationIdentity()
        .then(() => start())
        .catch(error => {
            console.error("❌ Error iniciando launcher:", error);

            void shutdown();
        });
});

/**
 * Cierre solicitado por Electron.
 */
app.on("before-quit", event => {
    if (shuttingDown) {
        return;
    }

    event.preventDefault();

    void shutdown();
});

/**
 * Ctrl+C durante desarrollo.
 */
process.on("SIGINT", () => {
    console.log("🛑 SIGINT recibido.");

    void shutdown();
});

process.on("SIGTERM", () => {
    console.log("🛑 SIGTERM recibido.");

    void shutdown();
});
