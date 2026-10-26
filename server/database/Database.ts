// server/database/Database.ts

import type BetterSqlite3 from "better-sqlite3";

import { getDatabase } from "@/server/database/db";

class DatabaseService {
    /*
     * Las sentencias preparadas se reutilizan: los repositorios
     * llaman a `prepare` en cada consulta con el mismo SQL.
     */
    private readonly statements = new Map<string, BetterSqlite3.Statement>();

    private owner: BetterSqlite3.Database | null = null;

    exec(sql: string) {
        return getDatabase().exec(sql);
    }

    transaction(run: () => void) {
        getDatabase().transaction(run)();
    }

    prepare(sql: string) {
        const database = getDatabase();

        // Si la conexión se ha reabierto, las sentencias anteriores ya no son válidas.
        if (database !== this.owner) {
            this.statements.clear();
            this.owner = database;
        }

        let statement = this.statements.get(sql);

        if (!statement) {
            statement = database.prepare(sql);
            this.statements.set(sql, statement);
        }

        return statement;
    }
}

export default new DatabaseService();
