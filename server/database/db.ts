// server/database/db.ts
import path from "node:path";
import fs from "node:fs";
import Database from "better-sqlite3";
import { DATABASE_PATH } from "@/server/infrastructure/storage/StoragePaths";

let db: Database.Database | null = null;

function createDatabase() {
    const database = new Database(path.join(DATABASE_PATH, "streaming.db"));
    database.pragma("journal_mode = WAL");
    database.pragma("foreign_keys = ON");
    return database;
}

export function getDatabase() {
    db ??= createDatabase();
    return db;
}

export function closeDatabase() {
    if (!db) {
        console.log("[Database] No había una conexión SQLite abierta.");
        return;
    }

    try {
        db.pragma("wal_checkpoint(TRUNCATE)");
    } catch (error) {
        console.error("[Database] Error haciendo checkpoint del WAL:", error);
    }

    db.close();
    db = null;

    console.log("[Database] SQLite cerrada. Comprobando acceso al archivo...");

    const databaseFile = path.join(DATABASE_PATH, "streaming.db");

    try {
        const handle = fs.openSync(databaseFile, "r+");
        fs.closeSync(handle);

        console.log("[Database] El archivo SQLite se puede abrir después de close().");
    } catch (error) {
        console.error("[Database] El archivo SQLite SIGUE bloqueado después de close():", error);
    }
}

export function reopenDatabase() {
    closeDatabase();
    db = createDatabase();

    console.log(`[Database] SQLite abierta (PID ${process.pid})`);

    return db;
}
