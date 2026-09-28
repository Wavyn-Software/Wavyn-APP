// electron/main.ts - TypeScript entry for Electron

import { type ChildProcess, spawn } from "node:child_process";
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

const nodeExecutable = process.env.npm_node_execpath ?? "node";

function startServer() {
    const tsxCommand = String.raw`${process.cwd()}\node_modules\.bin\tsx.cmd`;

    console.log("🚀 Iniciando backend...");

    serverProcess = spawn(tsxCommand, ["watch", "server/index.ts"], {
        stdio: "inherit",
        cwd: process.cwd(),
        shell: true,
        windowsHide: true
    });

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
    const nextCli = require.resolve("next/dist/bin/next");

    console.log("🚀 Iniciando Next.js...");

    nextProcess = spawn(nodeExecutable, [nextCli, "dev", "--port", String(PORT)], {
        stdio: "inherit",
        cwd: process.cwd()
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
    const iconPath = path.join(app.getAppPath(), String.raw`icons\OBS-Streaming.ico`);

    console.log("📁 app.getAppPath():", app.getAppPath());
    console.log("🖼️ iconPath:", iconPath);

    const icon = nativeImage.createFromPath(iconPath);

    console.log("🖼️ Icono vacío:", icon.isEmpty());
    console.log("🖼️ Tamaño:", icon.getSize());

    tray = new Tray(icon);

    tray.setToolTip("OBS-Streaming");

    const contextMenu = Menu.buildFromTemplate([
        {
            label: "OBS-Streaming",
            enabled: false,
            icon: icon
        },

        {
            type: "separator"
        },

        {
            label: "Abrir OBS-Streaming",
            icon: icon,
            click: () => {
                void shell.openExternal(URL);
            }
        },

        {
            label: "Reiniciar aplicación",
            click: () => {
                void requestRestart();
            }
        },

        {
            type: "separator"
        },

        {
            label: `Versión ${packageJson.version}`,
            enabled: false
        },

        {
            type: "separator"
        },

        {
            label: "Salir",
            role: "quit"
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

    if (serverProcess) {
        console.log("🛑 Cerrando backend...");

        serverProcess.kill();
        serverProcess = null;
    }

    if (nextProcess) {
        console.log("🛑 Cerrando Next.js...");

        nextProcess.kill();
        nextProcess = null;
    }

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
