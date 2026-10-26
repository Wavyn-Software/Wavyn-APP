// server/database/init.ts

import { getDatabase } from "./db";
import migration0001 from "./migrations/0001-initial";
import migration0002 from "./migrations/0002-alert-indexes";

const schema = [...migration0001, ...migration0002];

export default function initDatabase() {
    const db = getDatabase();

    for (const sql of schema) {
        db.exec(sql);
    }

    console.log("✅ SQLite inicializada");
}
