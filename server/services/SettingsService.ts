// server/services/SettingsService.ts
import defaults from "@/server/config/defaults.json";

import SettingsRepository from "@/server/repositories/SettingsRepository";
import type { SettingsKey } from "@/shared/settings/SettingsKey";

class SettingsService {
    initialize() {
        for (const [key, value] of Object.entries(defaults) as [SettingsKey, unknown][]) {
            if (SettingsRepository.get(key) !== null) continue;

            SettingsRepository.set(key, String(value));
        }
    }

    get(key: SettingsKey) {
        return SettingsRepository.get(key);
    }

    getAll() {
        return SettingsRepository.all();
    }

    update(
        key: SettingsKey,

        value: string
    ) {
        SettingsRepository.set(
            key,

            value
        );
    }

    set(key: SettingsKey, value: string) {
        SettingsRepository.set(key, value);
    }
}

export default new SettingsService();
