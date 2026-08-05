// electron/main.ts - TypeScript entry for Electron
import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { Menu, Tray, app } from "electron";
import net from "node:net";

let tray: Tray | null = null;
let backendProcess: ReturnType<typeof spawn> | null = null;

function startBackend() {
    if (backendProcess) return;

    // If a Command Server is already listening, assume backend is running.
    const isPortOpen = (host: string, port: number, timeout = 200) => {
        return new Promise<boolean>(resolve => {
            const socket = new net.Socket();
            let resolved = false;

            socket.setTimeout(timeout);
            socket.once("connect", () => {
                resolved = true;
                socket.destroy();
                resolve(true);
            });

            socket.once("timeout", () => {
                if (!resolved) {
                    resolved = true;
                    socket.destroy();
                    resolve(false);
                }
            });

            socket.once("error", () => {
                if (!resolved) {
                    resolved = true;
                    socket.destroy();
                    resolve(false);
                }
            });

            socket.connect(port, host);
        });
    };

    isPortOpen("127.0.0.1", 5182)
        .then(open => {
            if (open) {
                console.log("Command Server already listening on 127.0.0.1:5182 — skipping backend spawn");
                return;
            }

            // spawn npx directly without shell when possible (safer)
            try {
                backendProcess = spawn("npx", ["tsx", "server/bootstrap-electron.ts"], {
                    cwd: path.resolve(__dirname, ".."),
                    stdio: "inherit",
                    shell: false
                });
            } catch (err) {
                // fallback to shell=true for environments where npx is a shell wrapper
                backendProcess = spawn("npx", ["tsx", "server/bootstrap-electron.ts"], {
                    cwd: path.resolve(__dirname, ".."),
                    stdio: "inherit",
                    shell: true
                });
            }
        })
        .catch(() => {
            // On error, attempt to spawn anyway
            backendProcess = spawn("npx", ["tsx", "server/bootstrap-electron.ts"], {
                cwd: path.resolve(__dirname, ".."),
                stdio: "inherit",
                shell: true
            });

            backendProcess.on("exit", () => {
                backendProcess = null;
            });
        });
}

function stopBackend() {
    if (!backendProcess) return;

    backendProcess.kill();
    backendProcess = null;
}

app.whenReady().then(() => {
    try {
        const iconPath = path.join(__dirname, "icon.png");

        if (fs.existsSync(iconPath)) {
            tray = new Tray(iconPath);

            const contextMenu = Menu.buildFromTemplate([
                { label: "Start Backend", click: startBackend },
                { label: "Stop Backend", click: stopBackend },
                { label: "Quit", click: () => app.quit() }
            ]);

            tray.setToolTip("Streaming backend");
            tray.setContextMenu(contextMenu);
        } else {
            console.warn("Tray icon not found at", iconPath, "- continuing without tray");
        }

        startBackend();
    } catch (err) {
        console.error("Error in app.whenReady handler:", err);
    }
});

app.on("window-all-closed", () => {
    // Intentionally do nothing so the app doesn't quit when all windows close.
});
