// server/modules/streamelements/repositories/ExternalEventRepository.ts

import Database from "@/server/database/Database";

import type { Platform } from "@/shared/platform/Platform";

class ExternalEventRepository {
    exists(provider: string, platform: Platform, type: string, eventId: string) {
        const row = Database.prepare(
            `
            SELECT 1

            FROM external_events

            WHERE provider = ?
            AND platform = ?
            AND type = ?
            AND event_id = ?

            LIMIT 1
            `
        ).get(provider, platform, type, eventId);

        return row !== undefined;
    }

    create(provider: string, platform: Platform, type: string, eventId: string) {
        Database.prepare(
            `
        INSERT INTO external_events(
            provider,
            platform,
            type,
            event_id,
            created_at
        )

        VALUES(
            ?,?,?,?,?
        )
        `
        ).run(provider, platform, type, eventId, Date.now());
    }

    remove(provider: string, platform: Platform, type: string, eventId: string) {
        Database.prepare(
            `
            DELETE

            FROM external_events

            WHERE provider = ?
            AND platform = ?
            AND type = ?
            AND event_id = ?
            `
        ).run(provider, platform, type, eventId);
    }

    clear(provider: string, platform?: Platform) {
        if (platform) {
            Database.prepare(
                `
                DELETE

                FROM external_events

                WHERE provider = ?
                AND platform = ?
                `
            ).run(provider, platform);

            return;
        }

        Database.prepare(
            `
            DELETE

            FROM external_events

            WHERE provider = ?
            `
        ).run(provider);
    }

    createIfNotExists(provider: string, platform: Platform, type: string, eventId: string) {
        if (this.exists(provider, platform, type, eventId)) {
            return false;
        }

        this.create(provider, platform, type, eventId);

        return true;
    }
}

export default new ExternalEventRepository();
