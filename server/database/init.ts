// server/database/init.ts

import { getDatabase } from "./db";
import schema from "./schema";

export default function initDatabase() {
    const db = getDatabase();

    for (const sql of schema) {
        db.exec(sql);
    }

    console.log("✅ SQLite inicializada");
}
