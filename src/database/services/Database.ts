import db from "../db";

class Database {
    prepare(sql: string) {
        return db.prepare(sql);
    }

    exec(sql: string) {
        return db.exec(sql);
    }

    pragma(sql: string) {
        return db.pragma(sql);
    }
}

export default new Database();
