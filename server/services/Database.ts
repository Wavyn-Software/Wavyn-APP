// server/services/Database.ts
import db from "@/server/database/db";

class DatabaseService {
    exec(sql: string) {
        return db.exec(sql);
    }

    prepare(sql: string) {
        return db.prepare(sql);
    }
}

export default new DatabaseService();
