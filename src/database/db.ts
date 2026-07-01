import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const dataDir = path.join(process.cwd(), "storage/database");

if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(path.join(dataDir, "streaming.db"));

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export default db;
