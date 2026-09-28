// src/app/api/storage/route.ts

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import crypto from "node:crypto";

import { ZipArchive } from "archiver";

import { getDatabase } from "@/server/database/db";
import { STORAGE_PATH } from "@/server/infrastructure/path/appplicationPath";

function getExportFileName() {
    const now = new Date();

    const pad = (value: number) => value.toString().padStart(2, "0");

    const date = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-");

    const time = [pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds())].join("-");

    return `OBS-Stream-${date}_${time}.zip`;
}

function sendCommand(command: object): Promise<{
    success: boolean;
    result?: {
        success?: boolean;
        message?: string;
    };
    error?: string;
}> {
    return new Promise((resolve, reject) => {
        const socket = net.createConnection({
            host: "127.0.0.1",
            port: 5182
        });

        let response = "";

        socket.setEncoding("utf8");

        socket.on("connect", () => {
            socket.write(JSON.stringify(command));
        });

        socket.on("data", data => {
            response += data;
        });

        socket.on("end", () => {
            try {
                resolve(JSON.parse(response));
            } catch {
                reject(new Error("El servidor de comandos devolvió una respuesta no válida."));
            }
        });

        socket.on("error", error => {
            reject(error);
        });
    });
}

export async function GET() {
    let temporaryDatabasePath: string | null = null;

    try {
        const archive = new ZipArchive({
            zlib: {
                level: 9
            }
        });

        const chunks: Buffer[] = [];

        const finished = new Promise<Buffer>((resolve, reject) => {
            archive.on("data", chunk => {
                chunks.push(Buffer.from(chunk));
            });

            archive.on("end", () => {
                resolve(Buffer.concat(chunks));
            });

            archive.on("error", reject);
        });

        if (fs.existsSync(STORAGE_PATH)) {
            const assetsPath = path.join(STORAGE_PATH, "assets");

            /*
             * Exportamos todos los assets.
             */
            if (fs.existsSync(assetsPath)) {
                archive.directory(assetsPath, "OBS-Stream/Storage/assets");
            }

            /*
             * Creamos una copia independiente y consistente
             * de SQLite.
             *
             * No copiamos directamente application.db porque
             * SQLite utiliza WAL y los últimos cambios pueden
             * encontrarse todavía en application.db-wal.
             */
            const temporaryDirectory = path.join(os.tmpdir(), "OBS-Stream");

            await fs.promises.mkdir(temporaryDirectory, {
                recursive: true
            });

            temporaryDatabasePath = path.join(temporaryDirectory, `export-${crypto.randomUUID()}.db`);

            const db = getDatabase();

            db.prepare("VACUUM INTO ?").run(temporaryDatabasePath);

            archive.file(temporaryDatabasePath, {
                name: "OBS-Stream/Storage/database/application.db"
            });
        }

        await archive.finalize();

        const buffer = await finished;

        return new Response(new Uint8Array(buffer), {
            status: 200,
            headers: {
                "Content-Type": "application/zip",
                "Content-Disposition": `attachment; filename="${getExportFileName()}"`,
                "Content-Length": buffer.length.toString()
            }
        });
    } catch (error) {
        console.error("[Storage] Error exportando almacenamiento:", error);

        return Response.json(
            {
                error: "No se ha podido exportar el almacenamiento."
            },
            {
                status: 500
            }
        );
    } finally {
        /*
         * Eliminamos la copia temporal de SQLite.
         */
        if (temporaryDatabasePath) {
            try {
                await fs.promises.rm(temporaryDatabasePath, {
                    force: true
                });
            } catch (error) {
                console.error("[Storage] Error eliminando la copia temporal de SQLite:", error);
            }
        }
    }
}

export async function POST(request: Request) {
    let temporaryFilePath: string | null = null;

    try {
        const formData = await request.formData();
        const file = formData.get("file");

        if (!(file instanceof File)) {
            return Response.json(
                {
                    error: "No se ha recibido ningún archivo."
                },
                {
                    status: 400
                }
            );
        }

        if (!file.name.toLowerCase().endsWith(".zip")) {
            return Response.json(
                {
                    error: "El archivo debe ser un ZIP."
                },
                {
                    status: 400
                }
            );
        }

        /*
         * Los archivos temporales de importación se guardan
         * en el directorio temporal del sistema.
         */
        const temporaryDirectory = path.join(os.tmpdir(), "OBS-Stream");

        await fs.promises.mkdir(temporaryDirectory, {
            recursive: true
        });

        /*
         * Creamos un nombre temporal aleatorio.
         */
        const temporaryFileName = `.storage-import-${crypto.randomUUID()}.zip`;

        temporaryFilePath = path.join(temporaryDirectory, temporaryFileName);

        /*
         * Guardamos el ZIP temporalmente.
         */
        const buffer = Buffer.from(await file.arrayBuffer());

        await fs.promises.writeFile(temporaryFilePath, buffer);

        /*
         * La importación real se ejecuta en el proceso
         * server/index.ts mediante CommandServer.
         */
        const response = await sendCommand({
            type: "storage.import",
            data: {
                filePath: temporaryFilePath
            }
        });

        /*
         * Si CommandServer devuelve un error.
         */
        if (!response.success) {
            throw new Error(response.error ?? "No se ha podido importar el almacenamiento.");
        }

        /*
         * El StorageService devuelve el resultado
         * de la importación.
         */
        if (response.result?.success === false) {
            throw new Error(response.result.message ?? "No se ha podido importar el almacenamiento.");
        }

        /*
         * StorageService ya se encarga de eliminar
         * el ZIP temporal.
         */
        temporaryFilePath = null;

        return Response.json({
            success: true,
            message: response.result?.message ?? "Almacenamiento importado correctamente."
        });
    } catch (error) {
        console.error("[Storage] Error importando almacenamiento:", error);

        /*
         * Si el comando no llegó a ejecutarse o falló
         * antes de que StorageService pudiera eliminar
         * el archivo, lo limpiamos desde aquí.
         */
        if (temporaryFilePath) {
            await fs.promises
                .rm(temporaryFilePath, {
                    force: true
                })
                .catch(() => undefined);
        }

        let message = "No se ha podido importar el almacenamiento.";

        if (error instanceof Error) {
            if ("code" in error && error.code === "ECONNREFUSED") {
                message = "El servidor de la aplicación no está disponible.";
            } else {
                message = error.message;
            }
        }

        return Response.json(
            {
                error: message
            },
            {
                status: 500
            }
        );
    }
}
