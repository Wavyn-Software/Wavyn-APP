// server/services/SettingsService.ts
import defaults from "@/server/config/defaults.json";

import SettingsRepository from "@/server/repositories/SettingsRepository";

class SettingsService {
    initialize() {
        for (const [key, value] of Object.entries(defaults)) {
            if (SettingsRepository.get(key) !== null) continue;

            SettingsRepository.set(key, String(value));
        }
    }

    get(key: string) {
        return SettingsRepository.get(key);
    }

    getAll() {
        return SettingsRepository.all();
    }

    update(
        key: string,

        value: string
    ) {
        SettingsRepository.set(
            key,

            value
        );
    }

    set(key: string, value: string) {
        SettingsRepository.set(key, value);
    }
}

export default new SettingsService();
