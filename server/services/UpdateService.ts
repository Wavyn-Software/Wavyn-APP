// server/services/UpdateService.ts

import fs, { createWriteStream } from "node:fs";
import os from "node:os";
import path from "node:path";

const UPDATE_DOWNLOAD_URL = "https://bcknd.xtomanuel.dev/wavyn-app/download";

export type UpdateStatus = "idle" | "downloading" | "ready" | "installing" | "completed" | "error";

export interface UpdateState {
    status: UpdateStatus;
    progress: number;
    downloaded: number;
    total: number;
    installerPath?: string;
    error?: string;
}

class UpdateService {
    private state: UpdateState = {
        status: "idle",
        progress: 0,
        downloaded: 0,
        total: 0
    };

    getState(): UpdateState {
        return {
            ...this.state
        };
    }

    async start() {
        if (this.state.status === "downloading") {
            return this.getState();
        }

        if (this.state.status === "ready") {
            return this.getState();
        }

        this.state = {
            status: "downloading",
            progress: 0,
            downloaded: 0,
            total: 0
        };

        try {
            console.log("⬇️ Descargando actualización...");

            const installerPath = await this.download();

            this.state = {
                ...this.state,
                status: "ready",
                progress: 100,
                installerPath
            };

            console.log(`✅ Actualización preparada: ${installerPath}`);

            return this.getState();
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);

            console.error("❌ Error descargando actualización:", error);

            this.state = {
                ...this.state,
                status: "error",
                error: message
            };

            throw error;
        }
    }

    private async download(): Promise<string> {
        const response = await fetch(UPDATE_DOWNLOAD_URL, {
            headers: {
                Accept: "application/octet-stream",
                "User-Agent": "Wavyn-APP"
            }
        });

        if (!response.ok) {
            throw new Error(`Error descargando actualización: HTTP ${response.status}`);
        }

        if (!response.body) {
            throw new Error("La respuesta no contiene un body.");
        }

        const totalBytes = Number(response.headers.get("content-length") ?? 0);

        const installerPath = path.join(os.tmpdir(), "Wavyn-APP-update.exe");

        console.log(`📁 Instalador temporal: ${installerPath}`);

        if (fs.existsSync(installerPath)) {
            fs.rmSync(installerPath, {
                force: true
            });
        }

        const file = createWriteStream(installerPath);
        const reader = response.body.getReader();

        let downloadedBytes = 0;

        try {
            while (true) {
                const { done, value } = await reader.read();

                if (done) {
                    break;
                }

                if (!value) {
                    continue;
                }

                const buffer = Buffer.from(value);

                await new Promise<void>((resolve, reject) => {
                    file.write(buffer, error => {
                        if (error) {
                            reject(error);
                            return;
                        }

                        resolve();
                    });
                });

                downloadedBytes += value.byteLength;

                const progress = totalBytes > 0 ? (downloadedBytes / totalBytes) * 100 : 0;

                this.state = {
                    ...this.state,
                    downloaded: downloadedBytes,
                    total: totalBytes,
                    progress
                };

                console.log(`⬇️ ${progress.toFixed(1)}%`);
            }
        } finally {
            await new Promise<void>(resolve => {
                file.end(resolve);
            });
        }

        if (!fs.existsSync(installerPath)) {
            throw new Error("El instalador no se creó correctamente.");
        }

        const stat = fs.statSync(installerPath);

        if (stat.size === 0) {
            throw new Error("El instalador descargado está vacío.");
        }

        console.log(`✅ Descarga completada: ${stat.size} bytes`);

        return installerPath;
    }

    getInstallerPath(): string | null {
        return this.state.installerPath ?? null;
    }

    markInstalling(): void {
        if (this.state.status !== "ready") {
            throw new Error("La actualización no está preparada para instalarse.");
        }

        if (!this.state.installerPath) {
            throw new Error("No existe una ruta de instalador.");
        }

        this.state = {
            ...this.state,
            status: "installing"
        };

        console.log(`📦 Instalador marcado para instalación: ${this.state.installerPath}`);
    }
}

export default new UpdateService();
