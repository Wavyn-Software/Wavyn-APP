// src/app/api/storage/route.ts

import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import crypto from "node:crypto";

import { ZipArchive } from "archiver";

import { STORAGE_PATH } from "@/server/infrastructure/storage/StoragePaths";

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
            } catch (error) {
                reject(new Error("El servidor de comandos devolvió una respuesta no válida."));
            }
        });

        socket.on("error", error => {
            reject(error);
        });
    });
}

export async function GET() {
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

            const databasePath = path.join(STORAGE_PATH, "database");

            /*
             * Exportamos todos los assets.
             */
            if (fs.existsSync(assetsPath)) {
                archive.directory(assetsPath, "OBS-Stream/Storage/assets");
            }

            /*
             * Exportamos únicamente streaming.db.
             *
             * No incluimos:
             * - streaming.db-shm
             * - streaming.db-wal
             */
            const databaseFile = path.join(databasePath, "streaming.db");

            if (fs.existsSync(databaseFile)) {
                archive.file(databaseFile, {
                    name: "OBS-Stream/Storage/database/streaming.db"
                });
            }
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
         * Creamos un nombre temporal aleatorio.
         *
         * El archivo se guarda dentro de Storage para que
         * tanto Next.js como server/index.ts puedan acceder
         * a él.
         */
        const temporaryFileName = `.storage-import-${crypto.randomUUID()}.zip`;

        temporaryFilePath = path.join(STORAGE_PATH, temporaryFileName);

        await fs.promises.mkdir(STORAGE_PATH, {
            recursive: true
        });

        /*
         * Guardamos el ZIP temporalmente.
         */
        const buffer = Buffer.from(await file.arrayBuffer());

        await fs.promises.writeFile(temporaryFilePath, buffer);

        console.log("[Storage] ZIP temporal creado:", temporaryFilePath);

        /*
         * La importación real se ejecuta en el proceso
         * server/index.ts mediante CommandServer.
         *
         * De esta forma SQLite es cerrada en el mismo
         * proceso que la mantiene abierta.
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
         * El StorageService devuelve el resultado de
         * la importación.
         */
        if (response.result?.success === false) {
            throw new Error(response.result.message ?? "No se ha podido importar el almacenamiento.");
        }

        /*
         * El StorageService es responsable de eliminar
         * el archivo temporal.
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
