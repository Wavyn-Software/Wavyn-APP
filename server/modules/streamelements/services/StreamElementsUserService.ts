// server/modules/streamelements/services/StreamElementsUserService.ts

import SettingsRepository from "@/server/modules/settings/SettingsRepository";

import type { UserProfile } from "@/shared/models/UserProfile";
import type { Platform } from "@/shared/platform/Platform";
import { streamElementsKey } from "@/shared/settings/SettingsKey";

class StreamElementsUserService {
    private getKeys(platform: Platform) {
        return {
            id: streamElementsKey(platform, "user_id"),
            login: streamElementsKey(platform, "login"),
            displayName: streamElementsKey(platform, "display_name"),
            profileImageUrl: streamElementsKey(platform, "profile_image_url")
        };
    }

    get(platform: Platform): UserProfile | null {
        const keys = this.getKeys(platform);

        const id = SettingsRepository.get(keys.id);
        const login = SettingsRepository.get(keys.login);
        const displayName = SettingsRepository.get(keys.displayName);
        const profileImageUrl = SettingsRepository.get(keys.profileImageUrl);

        if (!id || !login || !displayName) {
            return null;
        }

        return {
            id,
            login,
            displayName,
            broadcasterType: "",
            profileImageUrl: profileImageUrl ?? ""
        };
    }

    save(platform: Platform, user: UserProfile) {
        const keys = this.getKeys(platform);

        SettingsRepository.set(keys.id, user.id);
        SettingsRepository.set(keys.login, user.login);
        SettingsRepository.set(keys.displayName, user.displayName);
        SettingsRepository.set(keys.profileImageUrl, user.profileImageUrl);
    }

    clear(platform: Platform) {
        for (const key of Object.values(this.getKeys(platform))) {
            SettingsRepository.remove(key);
        }
    }
}

export default new StreamElementsUserService();
