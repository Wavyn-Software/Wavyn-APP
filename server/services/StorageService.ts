// server/services/StorageService.ts

import fs from "node:fs";
import path from "node:path";

import AdmZip from "adm-zip";

import { closeDatabase, reopenDatabase } from "@/server/database/db";

import { ASSETS_PATH, DATABASE_PATH, STORAGE_PATH } from "@/server/infrastructure/storage/StoragePaths";

function isPathInside(parent: string, target: string) {
    const relative = path.relative(parent, target);

    return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

class StorageService {
    async import(filePath: string) {
        const tempPath = `${STORAGE_PATH}.importing`;

        let databaseClosed = false;

        try {
            if (!fs.existsSync(filePath)) {
                throw new Error("El archivo de importación no existe.");
            }

            const zip = new AdmZip(filePath);
            const entries = zip.getEntries();

            console.log(
                "[Storage] Entradas del ZIP:",
                entries.map(entry => entry.entryName)
            );

            await fs.promises.rm(tempPath, {
                recursive: true,
                force: true
            });

            await fs.promises.mkdir(tempPath, {
                recursive: true
            });

            const tempRoot = path.resolve(tempPath);

            const storagePrefix = "OBS-Stream/Storage/";

            let storageFound = false;

            /*
             * Extraemos el ZIP a una ubicación temporal.
             */
            for (const entry of entries) {
                const entryPath = entry.entryName.replaceAll("\\", "/").replace(/^\/+/, "");

                if (entryPath.includes("\0")) {
                    throw new Error("El ZIP contiene una ruta no válida.");
                }

                if (entryPath === "OBS-Stream/Storage" || entryPath === "OBS-Stream/Storage/") {
                    storageFound = true;
                    continue;
                }

                if (!entryPath.startsWith(storagePrefix)) {
                    continue;
                }

                storageFound = true;

                const storageRelativePath = entryPath.slice(storagePrefix.length);

                if (!storageRelativePath) {
                    continue;
                }

                /*
                 * Los archivos auxiliares de SQLite
                 * nunca se restauran.
                 */
                if (storageRelativePath === "database/streaming.db-shm" || storageRelativePath === "database/streaming.db-wal") {
                    console.log("[Storage] Ignorando archivo SQLite:", storageRelativePath);

                    continue;
                }

                /*
                 * Dentro de database únicamente
                 * restauramos streaming.db.
                 */
                if (storageRelativePath.startsWith("database/") && storageRelativePath !== "database/streaming.db") {
                    console.log("[Storage] Ignorando archivo de database:", storageRelativePath);

                    continue;
                }

                const destination = path.resolve(tempRoot, storageRelativePath);

                if (!isPathInside(tempRoot, destination)) {
                    throw new Error("El ZIP contiene una ruta no segura.");
                }

                if (entry.isDirectory) {
                    await fs.promises.mkdir(destination, {
                        recursive: true
                    });

                    continue;
                }

                await fs.promises.mkdir(path.dirname(destination), {
                    recursive: true
                });

                await fs.promises.writeFile(destination, entry.getData());
            }

            if (!storageFound) {
                throw new Error("El ZIP no contiene una carpeta OBS-Stream/Storage válida.");
            }

            /*
             * La base de datos es obligatoria.
             */
            const importedDatabaseFile = path.join(tempRoot, "database", "streaming.db");

            if (!fs.existsSync(importedDatabaseFile)) {
                throw new Error("El ZIP no contiene database/streaming.db.");
            }

            /*
             * Assets son opcionales.
             */
            const importedAssetsPath = path.join(tempRoot, "assets");

            const hasImportedAssets = fs.existsSync(importedAssetsPath);

            if (hasImportedAssets) {
                console.log("[Storage] El ZIP contiene assets.");
            } else {
                console.log("[Storage] El ZIP no contiene assets. Se conservarán los actuales.");
            }

            console.log("[Storage] Almacenamiento validado. Cerrando SQLite...");

            /*
             * IMPORTANTE:
             *
             * Este closeDatabase() se ejecuta en
             * server/index.ts, que es el proceso que
             * realmente utiliza SQLite.
             */
            closeDatabase();

            databaseClosed = true;

            console.log("[Storage] SQLite cerrada.");

            await new Promise(resolve => setTimeout(resolve, 1000));

            console.log("[Storage] Reemplazando base de datos...");

            await fs.promises.mkdir(DATABASE_PATH, {
                recursive: true
            });

            const currentDatabaseFile = path.join(DATABASE_PATH, "streaming.db");

            await fs.promises.rm(currentDatabaseFile, {
                force: true
            });

            await fs.promises.cp(importedDatabaseFile, currentDatabaseFile, {
                force: true
            });

            console.log("[Storage] Base de datos importada.");

            /*
             * ------------------------------------------------
             * ASSETS
             * ------------------------------------------------
             *
             * Si existen en el ZIP, los reemplazamos.
             * Si no existen, conservamos los actuales.
             */
            if (hasImportedAssets) {
                console.log("[Storage] Reemplazando assets...");

                await fs.promises.rm(ASSETS_PATH, {
                    recursive: true,
                    force: true
                });

                await fs.promises.cp(importedAssetsPath, ASSETS_PATH, {
                    recursive: true,
                    force: true
                });

                console.log("[Storage] Assets importados.");
            }

            /*
             * Limpiamos el ZIP temporal.
             */
            await fs.promises.rm(tempPath, {
                recursive: true,
                force: true
            });

            /*
             * Eliminamos el archivo ZIP original.
             */
            await fs.promises.rm(filePath, {
                force: true
            });

            /*
             * Volvemos a abrir SQLite.
             */
            reopenDatabase();

            databaseClosed = false;

            console.log("[Storage] SQLite reabierta correctamente.");

            return {
                success: true,
                message: "Almacenamiento importado correctamente."
            };
        } catch (error) {
            console.error("[Storage] Error importando almacenamiento:", error);

            if (databaseClosed) {
                try {
                    reopenDatabase();

                    databaseClosed = false;

                    console.log("[Storage] SQLite reabierta después del error.");
                } catch (reopenError) {
                    console.error("[Storage] Error reabriendo SQLite:", reopenError);
                }
            }

            await fs.promises
                .rm(tempPath, {
                    recursive: true,
                    force: true
                })
                .catch(() => undefined);

            /*
             * El ZIP temporal tampoco debe quedar
             * después de un error.
             */
            await fs.promises
                .rm(filePath, {
                    force: true
                })
                .catch(() => undefined);

            throw error;
        }
    }
}

export default new StorageService();
