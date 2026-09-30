// electron/main.ts - TypeScript entry for Electron

import fs from "node:fs";
import { type ChildProcess, execFile, spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import os from "node:os";

import packageJson from "../package.json";

import { Menu, Notification, Tray, app, nativeImage, shell } from "electron";

const PORT = 5180;
const URL = `http://localhost:${PORT}`;

const UPDATE_VERSION_URL = "https://bcknd.xtomanuel.dev/wavyn-app/version";
const UPDATE_DOWNLOAD_URL = "https://bcknd.xtomanuel.dev/wavyn-app/download";
const UPDATE_PAGE_URL = `${URL}/update`;
const UPDATE_CHECK_INTERVAL = 30 * 60 * 1000;
let lastNotifiedVersion: string | null = null;

let nextProcess: ChildProcess | null = null;
let serverProcess: ChildProcess | null = null;
let tray: Tray | null = null;

let shuttingDown = false;
let shutdownStarted = false;
let shutdownPromise: Promise<void> | null = null;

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

function parseVersion(version: string): number[] | null {
    const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(version.trim());

    if (!match) {
        return null;
    }

    return [Number(match[1]), Number(match[2]), Number(match[3])];
}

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
    }

    return false;
}

async function checkForUpdates() {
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

            return;
        }

        if (lastNotifiedVersion === remoteVersion) {
            console.log(`ℹ️ La versión v${remoteVersion} ya ha sido notificada.`);

            return;
        }

        lastNotifiedVersion = remoteVersion;

        console.log(`🆕 Nueva versión disponible: v${remoteVersion}`);

        showUpdateNotification(remoteVersion);
    } catch (error) {
        console.warn("⚠️ No se pudo comprobar si existe una actualización:", error);
    }
}

function showUpdateNotification(remoteVersion: string) {
    const notification = new Notification({
        title: "Nueva versión de Wavyn - APP",
        body: `La versión v${remoteVersion} ya está disponible.`,
        icon: getUpdateNotificationIcon(),
        silent: false
    });

    notification.on("click", () => {
        void shell.openExternal(UPDATE_PAGE_URL);
    });

    notification.show();
}

function getUpdateNotificationIcon(): string {
    if (app.isPackaged) {
        return path.join(process.resourcesPath, "icons", "Wavyn-APP.ico");
    }

    return path.join(app.getAppPath(), "icons", "Wavyn-APP.ico");
}

async function downloadUpdate(): Promise<string> {
    console.log("📥 Descargando actualización...");

    const response = await fetch(UPDATE_DOWNLOAD_URL);

    if (!response.ok) {
        throw new Error(`No se pudo descargar la actualización. HTTP ${response.status}`);
    }

    const contentLength = response.headers.get("content-length");

    if (!response.body) {
        throw new Error("La respuesta no contiene datos.");
    }

    const tempDirectory = path.join(os.tmpdir(), "wavyn-app-update");

    fs.mkdirSync(tempDirectory, {
        recursive: true
    });

    const installerPath = path.join(tempDirectory, "Wavyn-APP-Update.exe");

    const fileHandle = await fs.promises.open(installerPath, "w");

    try {
        const reader = response.body.getReader();

        let downloaded = 0;

        while (true) {
            const { done, value } = await reader.read();

            if (done) {
                break;
            }

            await fileHandle.write(value);

            downloaded += value.byteLength;

            if (contentLength) {
                const total = Number(contentLength);
                const percentage = Math.round((downloaded / total) * 100);

                console.log(`📥 Actualización: ${percentage}%`);
            }
        }
    } finally {
        await fileHandle.close();
    }

    console.log(`✅ Actualización descargada: ${installerPath}`);

    return installerPath;
}

async function installUpdate() {
    try {
        console.log("🔄 Preparando actualización...");

        const installerPath = await downloadUpdate();

        console.log(`🚀 Lanzando instalador: ${installerPath}`);

        if (!fs.existsSync(installerPath)) {
            throw new Error("El instalador no existe después de la descarga.");
        }

        const currentPid = process.pid;

        spawn(installerPath, ["--updated", String(currentPid)], {
            detached: true,
            stdio: "ignore",
            windowsHide: false
        }).unref();

        console.log("✅ Instalador iniciado.");

        /*
         * A partir de aquí el instalador se encarga
         * de esperar a que terminemos.
         */
        await shutdown();
    } catch (error) {
        console.error("❌ Error durante la actualización:", error);
    }
}

/**
 * Mata un proceso y TODO su árbol de procesos.
 *
 * En Windows utilizamos:
 *
 * taskkill /PID <pid> /T /F
 *
 * /T = incluye procesos hijos
 * /F = fuerza el cierre
 */
function killProcessTree(child: ChildProcess | null, name: string): Promise<void> {
    if (!child?.pid) {
        return Promise.resolve();
    }

    const pid = child.pid;

    console.log(`🛑 Cerrando ${name} (PID ${pid})...`);

    if (process.platform === "win32") {
        return new Promise(resolve => {
            execFile(
                "taskkill",
                ["/PID", String(pid), "/T", "/F"],
                {
                    windowsHide: true
                },
                error => {
                    if (error) {
                        /*
                         * Si el proceso ya ha terminado, taskkill devuelve
                         * error. No debemos considerar esto un fallo real.
                         */
                        if (
                            error.message.includes("no se encontró el proceso") ||
                            error.message.includes("not found") ||
                            error.message.includes("no existe")
                        ) {
                            console.log(`ℹ️ ${name} (PID ${pid}) ya había terminado.`);
                        } else {
                            console.warn(`⚠️ taskkill no pudo cerrar ${name} (PID ${pid}):`, error.message);
                        }
                    } else {
                        console.log(`✅ ${name} y sus procesos hijos cerrados.`);
                    }

                    resolve();
                }
            );
        });
    }

    return new Promise(resolve => {
        let resolved = false;

        const finish = () => {
            if (resolved) {
                return;
            }

            resolved = true;
            resolve();
        };

        child.once("exit", finish);
        child.once("close", finish);

        try {
            child.kill("SIGTERM");
        } catch (error) {
            console.warn(`⚠️ No se pudo enviar SIGTERM a ${name}:`, error);
            finish();
            return;
        }

        setTimeout(() => {
            if (!resolved) {
                console.warn(`⚠️ ${name} no terminó después de 2 segundos.`);
                finish();
            }
        }, 2_000);
    });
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

        /*
         * Solo limpiamos la referencia si sigue siendo
         * exactamente el mismo proceso.
         */
        if (serverProcess === currentProcess) {
            serverProcess = null;
        }

        /*
         * Si el backend muere inesperadamente, cerramos
         * también Electron y Next.js.
         */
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

        /*
         * Si Next muere inesperadamente, cerramos toda
         * la aplicación.
         */
        if (!shuttingDown) {
            void shutdown();
        }
    });
}

/**
 * Espera a que Next.js responda.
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

            const request = http.get(URL, response => {
                response.resume();

                clearTimeout(timeout);

                console.log(`✅ Next.js responde en ${URL}`);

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
 * Crea el icono de la bandeja.
 */
function createTray() {
    const iconsPath = app.isPackaged ? path.join(process.resourcesPath, "icons") : path.join(app.getAppPath(), "icons");

    const iconPath = path.join(iconsPath, "Wavyn-APP.ico");

    tray = new Tray(iconPath);

    const menuIcon = (name: string) =>
        nativeImage.createFromPath(path.join(iconsPath, name)).resize({
            width: 16,
            height: 16
        });

    tray.setToolTip("Wavyn - APP");

    const contextMenu = Menu.buildFromTemplate([
        {
            label: "Wavyn - APP",
            enabled: false,
            icon: menuIcon("Wavyn-APP.ico"),
            type: "header"
        },

        {
            type: "separator"
        },

        {
            label: "Abrir Wavyn - APP",
            icon: menuIcon("external-link.png"),
            click: () => {
                void shell.openExternal(URL);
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
            type: "separator"
        },

        {
            label: `Versión ${packageJson.version}`,
            enabled: false,
            icon: menuIcon("info.png")
        },

        {
            type: "separator"
        },

        {
            label: "Salir",
            role: "quit",
            icon: menuIcon("x.png")
        }
    ]);

    tray.setContextMenu(contextMenu);

    tray.on("double-click", () => {
        void shell.openExternal(URL);
    });

    console.log("🔔 Tray iniciado.");
}

/**
 * Solicita al backend el reinicio.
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
                    })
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
                    })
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
 * Cierra completamente la aplicación.
 *
 * IMPORTANTE:
 * No utilizamos directamente childProcess.kill()
 * en Windows.
 *
 * taskkill /T /F elimina también los procesos hijos
 * creados por Node.
 */
async function shutdown() {
    if (shutdownPromise) {
        return shutdownPromise;
    }

    shuttingDown = true;

    shutdownPromise = (async () => {
        console.log("🛑 Cerrando launcher...");

        /*
         * Guardamos las referencias antes de ponerlas a null.
         */
        const currentServerProcess = serverProcess;
        const currentNextProcess = nextProcess;

        serverProcess = null;
        nextProcess = null;

        /*
         * Cerramos backend y Next.js incluyendo todos sus
         * procesos hijos.
         */
        await Promise.all([killProcessTree(currentServerProcess, "backend"), killProcessTree(currentNextProcess, "Next.js")]);

        console.log("✅ Procesos secundarios cerrados.");

        /*
         * Destruimos el tray.
         */
        if (tray) {
            tray.destroy();
            tray = null;
        }

        console.log("🛑 Cerrando proceso principal de Electron...");

        /*
         * IMPORTANTE:
         *
         * app.quit() puede dejar Electron vivo mientras termina
         * algún evento del event loop.
         *
         * Como ya hemos cerrado todos los procesos secundarios,
         * hacemos una salida definitiva.
         */
        app.exit(0);
    })();

    return shutdownPromise;
}

/**
 * Inicio principal.
 */
async function start() {
    console.log("🚀 Iniciando launcher...");

    startServer();
    startNext();

    await waitForNext();

    console.log(`🌐 Next.js disponible en ${URL}`);

    const configuration = await requestConfiguration();

    console.log(`⚙️ Configuración: autoOpenBrowser=${configuration.autoOpenBrowser}`);

    createTray();

    if (configuration.autoOpenBrowser) {
        await shell.openExternal(URL);

        console.log("🌐 Navegador abierto.");
    }

    console.log("🔎 Comprobando actualizaciones...");
    void checkForUpdates();

    setInterval(() => {
        void checkForUpdates();
    }, UPDATE_CHECK_INTERVAL);

    console.log("🛡️ Launcher ejecutándose en segundo plano.");
}

/**
 * Electron listo.
 */
void app.whenReady().then(() => {
    void start().catch(error => {
        console.error("❌ Error iniciando launcher:", error);

        void shutdown();
    });
});

/**
 * Cierre solicitado por Electron.
 *
 * Evitamos que Electron termine antes de cerrar
 * los procesos secundarios.
 */
app.on("before-quit", event => {
    if (shutdownStarted) {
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
