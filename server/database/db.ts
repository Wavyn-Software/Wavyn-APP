import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const databaseDir = path.join(process.cwd(), "storage", "database");

fs.mkdirSync(databaseDir, {
    recursive: true
});

const db = new Database(path.join(databaseDir, "streaming.db"));

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export default db;
