// server/services/UpdateService.ts

import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";

export type UpdateStatus = "idle" | "downloading" | "installing" | "completed" | "error";

export interface UpdateProgress {
    status: UpdateStatus;
    progress: number;
    downloaded: number;
    total: number;
    version?: string;
    filePath?: string;
    error?: string;
}

const UPDATE_DOWNLOAD_URL = "https://bcknd.xtomanuel.dev/wavyn-app/download";

class UpdateService {
    private state: UpdateProgress = {
        status: "idle",
        progress: 0,
        downloaded: 0,
        total: 0
    };

    private updatePromise: Promise<void> | null = null;

    getStatus(): UpdateProgress {
        return {
            ...this.state
        };
    }

    isUpdating(): boolean {
        return this.state.status === "downloading" || this.state.status === "installing";
    }

    async startUpdate(version?: string): Promise<UpdateProgress> {
        if (this.isUpdating()) {
            return this.getStatus();
        }

        this.updatePromise = this.downloadUpdate(version);

        void this.updatePromise.catch(error => {
            console.error("❌ Error durante la actualización:", error);
        });

        return this.getStatus();
    }

    private async downloadUpdate(version?: string): Promise<void> {
        try {
            this.state = {
                status: "downloading",
                progress: 0,
                downloaded: 0,
                total: 0,
                version
            };

            console.log("🔄 Iniciando descarga de actualización...");
            console.log(`🌐 URL: ${UPDATE_DOWNLOAD_URL}`);

            const response = await fetch(UPDATE_DOWNLOAD_URL);

            if (!response.ok) {
                throw new Error(`El servidor de actualización respondió HTTP ${response.status}`);
            }

            if (!response.body) {
                throw new Error("La respuesta de actualización no contiene un cuerpo.");
            }

            const contentLength = response.headers.get("content-length");

            const total = contentLength ? Number.parseInt(contentLength, 10) : 0;

            this.state.total = Number.isFinite(total) ? total : 0;

            const installerDirectory = this.getInstallerDirectory();

            fs.mkdirSync(installerDirectory, {
                recursive: true
            });

            const installerPath = path.join(installerDirectory, "Wavyn-APP-Update.exe");

            this.state.filePath = installerPath;

            console.log(`📦 Instalador: ${installerPath}`);

            const file = fs.createWriteStream(installerPath);

            let downloaded = 0;

            const progressStream = new TransformStream<Uint8Array, Uint8Array>({
                transform: (chunk, controller) => {
                    downloaded += chunk.byteLength;

                    this.state.downloaded = downloaded;

                    if (this.state.total > 0) {
                        this.state.progress = Math.min(100, (downloaded / this.state.total) * 100);
                    }

                    controller.enqueue(chunk);
                }
            });

            await pipeline(response.body.pipeThrough(progressStream), file);

            this.state.downloaded = downloaded;

            if (this.state.total > 0) {
                this.state.progress = 100;
            }

            console.log(`✅ Descarga completada: ${downloaded} bytes`);

            this.state.status = "installing";

            console.log("📦 Instalador descargado. Preparado para instalar.");
        } catch (error) {
            console.error("❌ Error descargando actualización:", error);

            this.state = {
                ...this.state,
                status: "error",
                error: error instanceof Error ? error.message : String(error)
            };

            throw error;
        } finally {
            this.updatePromise = null;
        }
    }

    private getInstallerDirectory(): string {
        /**
         * El backend corre dentro de la aplicación.
         *
         * En desarrollo:
         *
         *     server/
         *
         * En producción:
         *
         *     resources/server/
         *
         * No debemos guardar el instalador dentro
         * del directorio de instalación porque
         * Windows podría impedir modificarlo.
         *
         * Por eso usamos un directorio temporal.
         */

        const tempDirectory = process.env.TEMP;

        if (tempDirectory) {
            return path.join(tempDirectory, "Wavyn-APP", "updates");
        }

        return path.join(process.cwd(), "updates");
    }

    setInstalling(): void {
        this.state.status = "installing";
        this.state.progress = 100;

        console.log("📦 Estado de actualización: installing");
    }

    setCompleted(): void {
        this.state.status = "completed";
        this.state.progress = 100;

        console.log("✅ Actualización completada.");
    }

    setError(error: unknown): void {
        this.state = {
            ...this.state,
            status: "error",
            error: error instanceof Error ? error.message : String(error)
        };
    }

    reset(): void {
        if (this.isUpdating()) {
            return;
        }

        this.state = {
            status: "idle",
            progress: 0,
            downloaded: 0,
            total: 0
        };
    }
}

export default new UpdateService();
