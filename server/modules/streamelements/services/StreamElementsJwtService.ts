// server/modules/streamelements/services/StreamElementsJwtService.ts

import SettingsRepository from "@/server/modules/settings/SettingsRepository";
import type { Platform } from "@/shared/platform/Platform";
import { streamElementsKey } from "@/shared/settings/SettingsKey";

class StreamElementsJwtService {
    get(platform: Platform): string | null {
        return SettingsRepository.get(streamElementsKey(platform, "jwt"));
    }

    getOrThrow(platform: Platform): string {
        const jwt = this.get(platform);

        if (!jwt) {
            throw new Error(`StreamElements JWT de ${platform} no configurado.`);
        }

        return jwt;
    }

    set(platform: Platform, jwt: string) {
        SettingsRepository.set(streamElementsKey(platform, "jwt"), jwt);
    }

    remove(platform: Platform) {
        SettingsRepository.remove(streamElementsKey(platform, "jwt"));
    }

    isConfigured(platform: Platform): boolean {
        return this.get(platform) !== null;
    }
}

export default new StreamElementsJwtService();
