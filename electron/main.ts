// electron/main.ts - TypeScript entry for Electron

import fs from "node:fs";
import { type ChildProcess, execFile, spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";

import packageJson from "../package.json";

import { Menu, Tray, app, nativeImage, shell } from "electron";

const PORT = 5180;
const URL = `http://localhost:${PORT}`;

let nextProcess: ChildProcess | null = null;
let serverProcess: ChildProcess | null = null;
let tray: Tray | null = null;
let shuttingDown = false;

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
                        console.error(`❌ Error cerrando ${name} (PID ${pid}):`, error.message);
                    } else {
                        console.log(`✅ ${name} y sus procesos hijos cerrados.`);
                    }

                    resolve();
                }
            );
        });
    }

    return new Promise(resolve => {
        child.once("exit", () => {
            resolve();
        });

        child.kill("SIGTERM");

        setTimeout(() => {
            resolve();
        }, 2_000);
    });
}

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

    serverProcess.on("error", error => {
        console.error("❌ Error iniciando backend:", error);
    });

    serverProcess.on("exit", (code, signal) => {
        console.log(`[Electron] Backend finalizó (code=${code}, signal=${signal})`);

        serverProcess = null;

        if (!shuttingDown) {
            void shutdown();
        }
    });
}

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

    nextProcess.on("error", error => {
        console.error("❌ Error iniciando Next.js:", error);
    });

    nextProcess.on("exit", (code, signal) => {
        console.log(`[Electron] Next finalizó (code=${code}, signal=${signal})`);

        nextProcess = null;

        if (!shuttingDown) {
            void shutdown();
        }
    });
}

function waitForNext() {
    return new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error("Next.js no inició a tiempo."));
        }, 30_000);

        const check = () => {
            const request = http.get(URL, response => {
                response.resume();

                clearTimeout(timeout);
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

async function shutdown() {
    if (shuttingDown) {
        return;
    }

    shuttingDown = true;

    console.log("🛑 Cerrando launcher...");

    /*
     * Primero cerramos los procesos hijos.
     *
     * Promise.all permite cerrar ambos árboles en paralelo
     * y esperar a que taskkill termine.
     */
    await Promise.all([killProcessTree(serverProcess, "backend"), killProcessTree(nextProcess, "Next.js")]);

    serverProcess = null;
    nextProcess = null;

    console.log("✅ Procesos secundarios cerrados.");

    if (tray) {
        tray.destroy();
        tray = null;
    }

    app.quit();
}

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

    console.log("🛡️ Launcher ejecutándose en segundo plano.");
}

app.whenReady().then(() => {
    void start().catch(error => {
        console.error("❌ Error iniciando launcher:", error);

        void shutdown();
    });
});

app.on("before-quit", event => {
    if (shuttingDown) {
        return;
    }

    event.preventDefault();

    void shutdown();
});

/*
 * Señales recibidas durante desarrollo.
 *
 * Ctrl+C desde la terminal puede terminar Electron
 * directamente, por lo que intentamos ejecutar el mismo
 * cierre ordenado que utiliza el botón "Salir".
 */
process.on("SIGINT", () => {
    console.log("🛑 SIGINT recibido.");

    void shutdown();
});

process.on("SIGTERM", () => {
    console.log("🛑 SIGTERM recibido.");

    void shutdown();
});
