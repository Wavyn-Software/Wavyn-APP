// server/repositories/SettingsRepository.ts

import type { Setting } from "@/shared/models/Setting";

import Database from "@/server/services/Database";
import type { SettingsKey } from "@/shared/settings/SettingsKey";

class SettingsRepository {
    all() {
        return Database.prepare(
            `
            SELECT
                key,
                value
            FROM settings
            ORDER BY key
            `
        ).all() as Setting[];
    }

    update(
        key: SettingsKey,

        value: string
    ) {
        this.set(
            key,

            value
        );
    }

    get(key: SettingsKey): string | null {
        const stmt = Database.prepare(
            `
            SELECT value
            FROM settings
            WHERE key = ?
            `
        );

        const row = stmt.get(key) as { value: string } | undefined;

        return row?.value ?? null;
    }

    set(
        key: SettingsKey,

        value: string,

        type = "string",

        category = "general"
    ) {
        const stmt = Database.prepare(
            `
            INSERT INTO settings(
                key,
                value,
                type,
                category,
                updated_at
            )
            VALUES(
                ?,
                ?,
                ?,
                ?,
                ?
            )

            ON CONFLICT(key)
            DO UPDATE SET
                value=excluded.value,
                type=excluded.type,
                category=excluded.category,
                updated_at=excluded.updated_at
            `
        );

        stmt.run(
            key,

            value,

            type,

            category,

            Date.now()
        );
    }

    remove(key: SettingsKey) {
        Database.prepare(
            `
        DELETE

        FROM settings

        WHERE key = ?
        `
        ).run(key);
    }
}

export default new SettingsRepository();
