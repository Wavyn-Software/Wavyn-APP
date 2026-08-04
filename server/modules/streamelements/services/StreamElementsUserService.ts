// server/services/StreamElementsUserService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";

import type { UserProfile } from "@/shared/models/UserProfile";
import { SettingsKey } from "@/shared/settings/SettingsKey";

class StreamElementsUserService {
    get(): UserProfile | null {
        const id = SettingsRepository.get(SettingsKey.STREAMELEMENTS_USER_ID);
        const login = SettingsRepository.get(SettingsKey.STREAMELEMENTS_LOGIN);
        const displayName = SettingsRepository.get(SettingsKey.STREAMELEMENTS_DISPLAY_NAME);
        const profileImageUrl = SettingsRepository.get(SettingsKey.STREAMELEMENTS_PROFILE_IMAGE_URL);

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

    save(user: UserProfile) {
        SettingsRepository.set(SettingsKey.STREAMELEMENTS_USER_ID, user.id);

        SettingsRepository.set(SettingsKey.STREAMELEMENTS_LOGIN, user.login);

        SettingsRepository.set(SettingsKey.STREAMELEMENTS_DISPLAY_NAME, user.displayName);

        SettingsRepository.set(SettingsKey.STREAMELEMENTS_PROFILE_IMAGE_URL, user.profileImageUrl);
    }

    clear() {
        const keys = [
            SettingsKey.STREAMELEMENTS_USER_ID,
            SettingsKey.STREAMELEMENTS_LOGIN,
            SettingsKey.STREAMELEMENTS_DISPLAY_NAME,
            SettingsKey.STREAMELEMENTS_PROFILE_IMAGE_URL
        ];

        for (const key of keys) {
            SettingsRepository.remove(key);
        }
    }
}

export default new StreamElementsUserService();
