// server/modules/streamelements/services/StreamElementsJwtService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";
import { Platform } from "@/shared/platform/Platform";
import { SettingsKey } from "@/shared/settings/SettingsKey";

class StreamElementsJwtService {
    private getKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_JWT;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_JWT;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_JWT;
        }
    }

    get(platform: Platform): string | null {
        return SettingsRepository.get(this.getKey(platform));
    }

    getOrThrow(platform: Platform): string {
        const jwt = this.get(platform);

        if (!jwt) {
            throw new Error(`StreamElements JWT de ${platform} no configurado.`);
        }

        return jwt;
    }

    set(platform: Platform, jwt: string) {
        SettingsRepository.set(this.getKey(platform), jwt);
    }

    remove(platform: Platform) {
        SettingsRepository.remove(this.getKey(platform));
    }

    isConfigured(platform: Platform): boolean {
        return this.get(platform) !== null;
    }
}

export default new StreamElementsJwtService();
