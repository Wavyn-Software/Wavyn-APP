// server/repositories/SettingsRepository.ts

import type { Setting } from "@/shared/models/Setting";

import Database from "@/server/services/Database";
import type { SettingsKey } from "@/shared/settings/SettingsKey";

class SettingsRepository {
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
