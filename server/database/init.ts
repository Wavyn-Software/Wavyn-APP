// server/database/init.ts

import { getDatabase } from "./db";
import migration0001 from "./migrations/0001-initial";
import migration0002 from "./migrations/0002-alert-indexes";
import migration0003 from "./migrations/0003-alert-feed-index";

const schema = [...migration0001, ...migration0002, ...migration0003];

export default function initDatabase() {
    const db = getDatabase();

    for (const sql of schema) {
        db.exec(sql);
    }

    console.log("✅ SQLite inicializada");
}
