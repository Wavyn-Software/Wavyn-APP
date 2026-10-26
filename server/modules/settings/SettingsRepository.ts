// server/modules/settings/SettingsRepository.ts

import type { Setting } from "@/shared/models/Setting";

import Database from "@/server/database/Database";
import defaults from "@/shared/settings/defaults.json";
import type { SettingsKey } from "@/shared/settings/SettingsKey";

class SettingsRepository {
    /**
     * Inserta los valores por defecto que todavía no existan (una sola transacción).
     */
    initializeDefaults() {
        const insert = Database.prepare(
            `
            INSERT OR IGNORE INTO settings (key, value, type, category, updated_at)
            VALUES (?, ?, 'string', 'general', ?)
            `
        );

        const now = Date.now();

        Database.transaction(() => {
            for (const [key, value] of Object.entries(defaults)) {
                insert.run(key, String(value), now);
            }
        });
    }

    all() {
        return Database.prepare(`SELECT key, value FROM settings ORDER BY key`).all() as Setting[];
    }

    get(key: SettingsKey): string | null {
        const row = Database.prepare(`SELECT value FROM settings WHERE key = ?`).get(key) as { value: string } | undefined;

        return row?.value ?? null;
    }

    set(key: SettingsKey, value: string, type = "string", category = "general") {
        Database.prepare(
            `
            INSERT INTO settings (key, value, type, category, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                type = excluded.type,
                category = excluded.category,
                updated_at = excluded.updated_at
            `
        ).run(key, value, type, category, Date.now());
    }

    remove(key: SettingsKey) {
        Database.prepare(`DELETE FROM settings WHERE key = ?`).run(key);
    }
}

export default new SettingsRepository();
