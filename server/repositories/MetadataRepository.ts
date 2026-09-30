import Database from "@/server/services/Database";

class MetadataRepository {
    get(key: string): string | null {
        const stmt = Database.prepare(`
            SELECT value
            FROM metadata
            WHERE key = ?
        `);

        const row = stmt.get(key) as { value: string } | undefined;

        return row?.value ?? null;
    }

    set(
        key: string,

        value: string
    ) {
        const stmt = Database.prepare(`
            INSERT INTO metadata(
                key,
                value
            )
            VALUES(
                ?,
                ?
            )
            ON CONFLICT(key)
            DO UPDATE SET

                value=excluded.value
        `);

        stmt.run(
            key,

            value
        );
    }
}

export default new MetadataRepository();
