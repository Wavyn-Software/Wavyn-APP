// server/modules/streamelements/services/StreamElementsJwtService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";
import { SettingsKey } from "@/shared/settings/SettingsKey";

class StreamElementsJwtService {
    private static readonly KEY = SettingsKey.STREAMELEMENTS_JWT;

    get(): string | null {
        return SettingsRepository.get(StreamElementsJwtService.KEY);
    }

    getOrThrow(): string {
        const jwt = this.get();

        if (!jwt) {
            throw new Error("StreamElements JWT no configurado.");
        }

        return jwt;
    }

    set(jwt: string) {
        SettingsRepository.set(StreamElementsJwtService.KEY, jwt);
    }

    remove() {
        SettingsRepository.remove(StreamElementsJwtService.KEY);
    }

    isConfigured(): boolean {
        return this.get() !== null;
    }
}

export default new StreamElementsJwtService();
