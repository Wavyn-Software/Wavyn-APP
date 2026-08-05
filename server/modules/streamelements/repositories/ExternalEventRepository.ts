// server/modules/streamelements/repositories/ExternalEventRepository.ts

import Database from "@/server/services/Database";

class ExternalEventRepository {
    exists(provider: string, type: string, eventId: string) {
        const row = Database.prepare(
            `
            SELECT 1

            FROM external_events

            WHERE provider = ?
            AND type = ?
            AND event_id = ?

            LIMIT 1
            `
        ).get(provider, type, eventId);

        return row !== undefined;
    }

    create(provider: string, type: string, eventId: string) {
        Database.prepare(
            `
            INSERT INTO external_events(
                provider,
                type,
                event_id,
                created_at
            )

            VALUES(
                ?,?,?,?
            )
            `
        ).run(provider, type, eventId, Date.now());
    }

    remove(provider: string, type: string, eventId: string) {
        Database.prepare(
            `
            DELETE

            FROM external_events

            WHERE provider = ?
            AND type = ?
            AND event_id = ?
            `
        ).run(provider, type, eventId);
    }

    clear(provider: string) {
        Database.prepare(
            `
            DELETE

            FROM external_events

            WHERE provider = ?
            `
        ).run(provider);
    }

    createIfNotExists(provider: string, type: string, externalId: string) {
        if (this.exists(provider, type, externalId)) {
            return false;
        }

        this.create(provider, type, externalId);

        return true;
    }
}

export default new ExternalEventRepository();
