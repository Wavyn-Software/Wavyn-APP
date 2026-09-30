// server/services/Database.ts

import { getDatabase } from "@/server/database/db";

class DatabaseService {
    exec(sql: string) {
        return getDatabase().exec(sql);
    }

    prepare(sql: string) {
        return getDatabase().prepare(sql);
    }
}

export default new DatabaseService();
