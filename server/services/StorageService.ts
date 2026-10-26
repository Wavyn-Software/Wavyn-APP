// server/services/StorageService.ts

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

import AdmZip from "adm-zip";
import type BetterSqlite3 from "better-sqlite3";

import { getDatabase } from "@/server/database/db";
import initDatabase from "@/server/database/init";
import { ASSETS_PATH } from "@/server/infrastructure/path/applicationPath";
import StreamElementsModule from "@/server/modules/streamelements/StreamElementsModule";

const DATABASE_ENTRY = "Wavyn-APP/Database/application.db";

const ASSETS_PREFIX = "Wavyn-APP/Storage/Assets/";

/** Orden en que se recrean los objetos: primero las tablas, después lo que depende de ellas. */
const OBJECT_ORDER = ["table", "index", "trigger", "view"] as const;

interface SqliteObject {
    type: string;
    name: string;
    sql: string | null;
}

function quote(identifier: string): string {
    return `"${identifier.replaceAll('"', '""')}"`;
}

/**
 * Importa una copia de seguridad (ZIP exportado desde Configuración):
 * sustituye la base de datos y restaura los assets.
 */
class StorageService {
    async import(filePath: string) {
        const tempDirectory = path.join(os.tmpdir(), "Wavyn-APP", crypto.randomUUID());

        const tempDatabasePath = path.join(tempDirectory, "Database", "application.db");

        const tempAssetsDirectory = path.join(tempDirectory, "Storage", "Assets");

        try {
            const { hasAssets } = await this.extractBackup(filePath, tempDatabasePath, tempAssetsDirectory);

            this.replaceDatabase(tempDatabasePath);

            /*
             * Una copia antigua puede no tener tablas o índices añadidos después:
             * se vuelve a aplicar el esquema actual (todo es "IF NOT EXISTS").
             */
            initDatabase();

            // Servicios que dependen de la configuración guardada en SQLite.
            await StreamElementsModule.reload();

            // Los assets solo se restauran si la base de datos se ha importado bien.
            if (hasAssets) {
                await fs.promises.mkdir(ASSETS_PATH, { recursive: true });

                await fs.promises.cp(tempAssetsDirectory, ASSETS_PATH, { recursive: true, force: true });
            }

            return {
                success: true,
                message: "El almacenamiento se ha importado correctamente."
            };
        } catch (error) {
            console.error("[Storage] Error importando almacenamiento:", error);

            throw error;
        } finally {
            await fs.promises
                .rm(tempDirectory, { recursive: true, force: true })
                .catch(error => console.error("[Storage] Error eliminando el directorio temporal:", error));

            await fs.promises
                .rm(filePath, { force: true })
                .catch(error => console.error("[Storage] Error eliminando el ZIP temporal:", error));
        }
    }

    /**
     * Extrae la base de datos y los assets del ZIP a un directorio temporal.
     */
    private async extractBackup(filePath: string, databasePath: string, assetsDirectory: string) {
        const entries = new AdmZip(filePath).getEntries();

        const entryName = (entry: AdmZip.IZipEntry) => entry.entryName.replaceAll("\\", "/");

        const databaseEntry = entries.find(entry => entryName(entry) === DATABASE_ENTRY);

        if (!databaseEntry) {
            throw new Error("El ZIP no contiene la base de datos application.db.");
        }

        await fs.promises.mkdir(path.dirname(databasePath), { recursive: true });

        await fs.promises.writeFile(databasePath, databaseEntry.getData());

        const assetEntries = entries.filter(entry => !entry.isDirectory && entryName(entry).startsWith(ASSETS_PREFIX));

        const root = path.resolve(assetsDirectory);

        for (const entry of assetEntries) {
            const destinationPath = path.resolve(root, entryName(entry).slice(ASSETS_PREFIX.length));

            // Evita que una entrada con "../" escriba fuera del directorio temporal.
            if (!destinationPath.startsWith(root + path.sep)) {
                throw new Error(`El ZIP contiene una ruta no válida: ${entry.entryName}`);
            }

            await fs.promises.mkdir(path.dirname(destinationPath), { recursive: true });

            await fs.promises.writeFile(destinationPath, entry.getData());
        }

        return { hasAssets: assetEntries.length > 0 };
    }

    /**
     * Sustituye el contenido de la base de datos por el de `importedPath`
     * en una única transacción: si algo falla, no se cambia nada.
     */
    private replaceDatabase(importedPath: string) {
        const db = getDatabase();

        db.prepare("ATTACH DATABASE ? AS imported").run(importedPath);

        // `foreign_keys` no se puede cambiar dentro de una transacción.
        db.pragma("foreign_keys = OFF");

        try {
            db.transaction(() => this.copySchemaAndData(db))();
        } finally {
            db.pragma("foreign_keys = ON");

            db.prepare("DETACH DATABASE imported").run();
        }
    }

    private copySchemaAndData(db: BetterSqlite3.Database) {
        const importedObjects = db
            .prepare(
                `
                SELECT type, name, sql
                FROM imported.sqlite_master
                WHERE sql IS NOT NULL
                  AND name NOT LIKE 'sqlite_%'
                ORDER BY name
                `
            )
            .all() as SqliteObject[];

        const ofType = (type: string) => importedObjects.filter(object => object.type === type && object.sql);

        // Se borra todo lo actual en orden inverso a las dependencias.
        for (const type of [...OBJECT_ORDER].reverse()) {
            const current = db
                .prepare(`SELECT name FROM main.sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%'`)
                .all(type) as { name: string }[];

            for (const { name } of current) {
                db.exec(`DROP ${type.toUpperCase()} IF EXISTS ${quote(name)}`);
            }
        }

        const tables = ofType("table");

        for (const table of tables) {
            db.exec(table.sql!);
        }

        for (const table of tables) {
            const columns = db.prepare(`PRAGMA imported.table_info(${quote(table.name)})`).all() as { name: string }[];

            if (columns.length === 0) {
                continue;
            }

            const columnList = columns.map(column => quote(column.name)).join(", ");

            db.exec(`
                INSERT INTO main.${quote(table.name)} (${columnList})
                SELECT ${columnList}
                FROM imported.${quote(table.name)}
            `);
        }

        // sqlite_sequence solo existe si alguna tabla usa AUTOINCREMENT.
        const hasSequence = db.prepare(`SELECT 1 FROM imported.sqlite_master WHERE name = 'sqlite_sequence'`).get();

        if (hasSequence) {
            const sequences = db.prepare(`SELECT name, seq FROM imported.sqlite_sequence`).all() as { name: string; seq: number }[];

            const update = db.prepare(`UPDATE main.sqlite_sequence SET seq = ? WHERE name = ?`);

            for (const sequence of sequences) {
                update.run(sequence.seq, sequence.name);
            }
        }

        for (const type of OBJECT_ORDER.slice(1)) {
            for (const object of ofType(type)) {
                db.exec(object.sql!);
            }
        }

        const integrity = db.prepare("PRAGMA integrity_check").get() as { integrity_check: string };

        if (integrity.integrity_check !== "ok") {
            throw new Error(`La comprobación de integridad ha fallado: ${integrity.integrity_check}`);
        }

        const foreignKeys = db.prepare("PRAGMA foreign_key_check").all();

        if (foreignKeys.length > 0) {
            throw new Error(`La comprobación de foreign keys ha encontrado ${foreignKeys.length} errores.`);
        }
    }
}

export default new StorageService();
