// server/database/init.ts
import db from "./db";
import schema from "./schema";

export default function initDatabase() {
    for (const sql of schema) {
        db.exec(sql);
    }

    console.log("✅ SQLite inicializada");
}
