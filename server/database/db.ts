// server/database/db.ts
import path from "node:path";
import Database from "better-sqlite3";
import { DATABASE_PATH } from "@/server/infrastructure/path/appplicationPath";

let db: Database.Database | null = null;

function createDatabase() {
    const database = new Database(path.join(DATABASE_PATH, "application.db"));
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
        return;
    }

    try {
        db.pragma("wal_checkpoint(TRUNCATE)");
    } catch (error) {
        console.error("[Database] Error haciendo checkpoint del WAL:", error);
    }

    db.close();
    db = null;
}

export function reopenDatabase() {
    closeDatabase();
    db = createDatabase();

    return db;
}
