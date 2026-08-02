import Database from "@/server/services/Database";

class TwitchImportRepository {
    exists(provider: string, type: string, externalId: string) {
        const row = Database.prepare(
            `
            SELECT 1

            FROM twitch_imports

            WHERE provider = ?
            AND type = ?
            AND external_id = ?

            LIMIT 1
            `
        ).get(provider, type, externalId);

        return row !== undefined;
    }

    create(provider: string, type: string, externalId: string) {
        Database.prepare(
            `
            INSERT INTO twitch_imports(
                provider,
                type,
                external_id,
                imported_at
            )

            VALUES(
                ?,?,?,?
            )
            `
        ).run(provider, type, externalId, Date.now());
    }
}

export default new TwitchImportRepository();
