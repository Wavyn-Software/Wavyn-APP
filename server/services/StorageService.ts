// server/services/StorageService.ts

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

import AdmZip from "adm-zip";

import { getDatabase } from "@/server/database/db";
import { ASSETS_PATH } from "@/server/infrastructure/path/appplicationPath";
import StreamElementsModule from "@/server/modules/streamelements/StreamElementsModule";

const DATABASE_ENTRY = "OBS-Stream/Storage/database/application.db";

interface SqliteObject {
    type: string;
    name: string;
    sql: string | null;
}

class StorageService {
    async import(filePath: string) {
        const tempDirectory = path.join(os.tmpdir(), "OBS-Stream", crypto.randomUUID());

        const tempDatabaseDirectory = path.join(tempDirectory, "database");

        const tempAssetsDirectory = path.join(tempDirectory, "assets");

        const tempDatabasePath = path.join(tempDatabaseDirectory, "application.db");

        let attached = false;

        try {
            const zip = new AdmZip(filePath);
            const entries = zip.getEntries();

            const databaseEntry = entries.find(entry => entry.entryName.replaceAll("\\", "/") === DATABASE_ENTRY);

            if (!databaseEntry) {
                throw new Error("El ZIP no contiene la base de datos application.db.");
            }

            const hasAssets = entries.some(entry =>
                entry.entryName.replaceAll("\\", "/").startsWith("OBS-Stream/Storage/assets/")
            );

            await fs.promises.mkdir(tempDatabaseDirectory, {
                recursive: true
            });

            /*
             * Extraemos únicamente application.db al directorio temporal.
             */
            await fs.promises.writeFile(tempDatabasePath, databaseEntry.getData());

            /*
             * Extraemos los assets al directorio temporal.
             */
            if (hasAssets) {
                for (const entry of entries) {
                    const entryName = entry.entryName.replaceAll("\\", "/");

                    if (entry.isDirectory || !entryName.startsWith("OBS-Stream/Storage/assets/")) {
                        continue;
                    }

                    const relativePath = entryName.slice("OBS-Stream/Storage/assets/".length);

                    const destinationPath = path.join(tempAssetsDirectory, relativePath);

                    await fs.promises.mkdir(path.dirname(destinationPath), {
                        recursive: true
                    });

                    await fs.promises.writeFile(destinationPath, entry.getData());
                }
            }

            const db = getDatabase();

            /*
             * Adjuntamos la base de datos importada.
             */
            db.prepare("ATTACH DATABASE ? AS imported").run(tempDatabasePath);

            attached = true;

            /*
             * Migramos toda la información dentro de una
             * única transacción.
             */
            const migrate = db.transaction(() => {
                db.pragma("foreign_keys = OFF");

                /*
                 * Obtener objetos de la BD importada.
                 */
                const importedObjects = db
                    .prepare(
                        `
                        SELECT
                            type,
                            name,
                            sql
                        FROM imported.sqlite_master
                        WHERE sql IS NOT NULL
                          AND name NOT LIKE 'sqlite_%'
                        ORDER BY
                            CASE type
                                WHEN 'table' THEN 0
                                WHEN 'index' THEN 1
                                WHEN 'trigger' THEN 2
                                WHEN 'view' THEN 3
                                ELSE 4
                            END,
                            name
                        `
                    )
                    .all() as SqliteObject[];

                /*
                 * Eliminar triggers actuales.
                 */
                const currentTriggers = db
                    .prepare(
                        `
                        SELECT name
                        FROM main.sqlite_master
                        WHERE type = 'trigger'
                        `
                    )
                    .all() as Array<{
                    name: string;
                }>;

                for (const trigger of currentTriggers) {
                    db.exec(`DROP TRIGGER IF EXISTS ${this.quote(trigger.name)}`);
                }

                /*
                 * Eliminar vistas actuales.
                 */
                const currentViews = db
                    .prepare(
                        `
                        SELECT name
                        FROM main.sqlite_master
                        WHERE type = 'view'
                        `
                    )
                    .all() as Array<{
                    name: string;
                }>;

                for (const view of currentViews) {
                    db.exec(`DROP VIEW IF EXISTS ${this.quote(view.name)}`);
                }

                /*
                 * Eliminar índices actuales.
                 */
                const currentIndexes = db
                    .prepare(
                        `
                        SELECT name
                        FROM main.sqlite_master
                        WHERE type = 'index'
                          AND name NOT LIKE 'sqlite_%'
                        `
                    )
                    .all() as Array<{
                    name: string;
                }>;

                for (const index of currentIndexes) {
                    db.exec(`DROP INDEX IF EXISTS ${this.quote(index.name)}`);
                }

                /*
                 * Eliminar tablas actuales.
                 */
                const currentTables = db
                    .prepare(
                        `
                        SELECT name
                        FROM main.sqlite_master
                        WHERE type = 'table'
                          AND name NOT LIKE 'sqlite_%'
                        `
                    )
                    .all() as Array<{
                    name: string;
                }>;

                for (const table of currentTables) {
                    db.exec(`DROP TABLE IF EXISTS ${this.quote(table.name)}`);
                }

                /*
                 * Crear las tablas importadas.
                 */
                const importedTables = importedObjects.filter(object => object.type === "table");

                for (const table of importedTables) {
                    if (!table.sql) {
                        continue;
                    }

                    db.exec(table.sql);
                }

                /*
                 * Copiar los datos de cada tabla.
                 */
                for (const table of importedTables) {
                    const columns = db.prepare(`PRAGMA imported.table_info(${this.quote(table.name)})`).all() as Array<{
                        name: string;
                    }>;

                    if (columns.length === 0) {
                        continue;
                    }

                    const columnList = columns.map(column => this.quote(column.name)).join(", ");

                    db.exec(`
                        INSERT INTO main.${this.quote(table.name)}
                            (${columnList})
                        SELECT ${columnList}
                        FROM imported.${this.quote(table.name)}
                    `);
                }

                /*
                 * Restaurar sqlite_sequence si existe.
                 */
                const importedSequence = db
                    .prepare(
                        `
                        SELECT name, seq
                        FROM imported.sqlite_sequence
                        `
                    )
                    .all() as Array<{
                    name: string;
                    seq: number;
                }>;

                for (const sequence of importedSequence) {
                    db.prepare(
                        `
                        UPDATE main.sqlite_sequence
                        SET seq = ?
                        WHERE name = ?
                        `
                    ).run(sequence.seq, sequence.name);
                }

                /*
                 * Crear índices.
                 */
                for (const index of importedObjects.filter(object => object.type === "index")) {
                    if (!index.sql) {
                        continue;
                    }

                    db.exec(index.sql);
                }

                /*
                 * Crear triggers.
                 */
                for (const trigger of importedObjects.filter(object => object.type === "trigger")) {
                    if (!trigger.sql) {
                        continue;
                    }

                    db.exec(trigger.sql);
                }

                /*
                 * Crear vistas.
                 */
                for (const view of importedObjects.filter(object => object.type === "view")) {
                    if (!view.sql) {
                        continue;
                    }

                    db.exec(view.sql);
                }

                db.pragma("foreign_keys = ON");

                /*
                 * Comprobar integridad de la BD.
                 */
                const integrity = db.prepare("PRAGMA integrity_check").get() as {
                    integrity_check: string;
                };

                if (integrity.integrity_check !== "ok") {
                    throw new Error(`La comprobación de integridad ha fallado: ${integrity.integrity_check}`);
                }

                /*
                 * Comprobar foreign keys.
                 */
                const foreignKeys = db.prepare("PRAGMA foreign_key_check").all();

                if (foreignKeys.length > 0) {
                    throw new Error(`La comprobación de foreign keys ha encontrado ${foreignKeys.length} errores.`);
                }
            });

            /*
             * Ejecutamos la migración.
             *
             * Si algo falla, better-sqlite3 hace rollback
             * automáticamente.
             */
            migrate();

            /*
             * La BD temporal ya no es necesaria.
             */
            db.prepare("DETACH DATABASE imported").run();

            attached = false;

            /*
             * Comprobamos que los datos están disponibles
             * inmediatamente en la BD principal.
             */

            /*
             * Ahora que la BD temporal está desacoplada,
             * podemos recargar los servicios que dependen
             * de la configuración almacenada en SQLite.
             */
            await StreamElementsModule.reload();

            /*
             * Los assets solo se restauran después de que la
             * migración de la BD haya terminado correctamente.
             */
            if (hasAssets) {
                await fs.promises.mkdir(ASSETS_PATH, {
                    recursive: true
                });

                await fs.promises.cp(tempAssetsDirectory, ASSETS_PATH, {
                    recursive: true,
                    force: true
                });
            }

            return {
                success: true,
                message: "El almacenamiento se ha importado correctamente."
            };
        } catch (error) {
            console.error("[Storage] Error importando almacenamiento:", error);

            throw error;
        } finally {
            /*
             * Si la importación ha fallado antes del DETACH,
             * desacoplamos la BD temporal.
             */
            if (attached) {
                try {
                    const db = getDatabase();

                    db.prepare("DETACH DATABASE imported").run();
                } catch (error) {
                    console.error("[Storage] Error desacoplando la BD temporal:", error);
                }
            }

            /*
             * Eliminamos todo el directorio temporal.
             */
            try {
                await fs.promises.rm(tempDirectory, {
                    recursive: true,
                    force: true
                });
            } catch (error) {
                console.error("[Storage] Error eliminando el directorio temporal:", error);
            }

            /*
             * Eliminamos el ZIP temporal.
             */
            try {
                await fs.promises.rm(filePath, {
                    force: true
                });
            } catch (error) {
                console.error("[Storage] Error eliminando el ZIP temporal:", error);
            }
        }
    }

    private quote(identifier: string): string {
        return `"${identifier.replaceAll('"', '""')}"`;
    }
}

export default new StorageService();
