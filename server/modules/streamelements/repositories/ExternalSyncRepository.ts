// server/modules/streamelements/repositories/ExternalSyncRepository.ts

import Database from "@/server/services/Database";

class ExternalSyncRepository {
    get(provider: string, type: string) {
        const row = Database.prepare(
            `
            SELECT event_id

            FROM external_sync

            WHERE provider = ?
            AND type = ?

            LIMIT 1
            `
        ).get(provider, type) as { event_id: string } | undefined;

        return row?.event_id ?? null;
    }

    set(provider: string, type: string, eventId: string) {
        Database.prepare(
            `
            INSERT INTO external_sync(
                provider,
                type,
                event_id
            )

            VALUES(
                ?,?,?
            )

            ON CONFLICT(provider, type)
            DO UPDATE SET
                event_id = excluded.event_id
            `
        ).run(provider, type, eventId);
    }

    clear(provider: string) {
        Database.prepare(
            `
            DELETE

            FROM external_sync

            WHERE provider = ?
            `
        ).run(provider);
    }
}

export default new ExternalSyncRepository();
