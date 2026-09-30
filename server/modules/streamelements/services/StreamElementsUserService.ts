// server/services/StreamElementsUserService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";

import type { UserProfile } from "@/shared/models/UserProfile";
import { Platform } from "@/shared/platform/Platform";
import { SettingsKey } from "@/shared/settings/SettingsKey";

class StreamElementsUserService {
    private getKeys(platform: Platform) {
        switch (platform) {
            case Platform.Twitch:
                return {
                    id: SettingsKey.STREAMELEMENTS_TWITCH_USER_ID,
                    login: SettingsKey.STREAMELEMENTS_TWITCH_LOGIN,
                    displayName: SettingsKey.STREAMELEMENTS_TWITCH_DISPLAY_NAME,
                    profileImageUrl: SettingsKey.STREAMELEMENTS_TWITCH_PROFILE_IMAGE_URL
                };

            case Platform.Kick:
                return {
                    id: SettingsKey.STREAMELEMENTS_KICK_USER_ID,
                    login: SettingsKey.STREAMELEMENTS_KICK_LOGIN,
                    displayName: SettingsKey.STREAMELEMENTS_KICK_DISPLAY_NAME,
                    profileImageUrl: SettingsKey.STREAMELEMENTS_KICK_PROFILE_IMAGE_URL
                };

            case Platform.YouTube:
                return {
                    id: SettingsKey.STREAMELEMENTS_YOUTUBE_USER_ID,
                    login: SettingsKey.STREAMELEMENTS_YOUTUBE_LOGIN,
                    displayName: SettingsKey.STREAMELEMENTS_YOUTUBE_DISPLAY_NAME,
                    profileImageUrl: SettingsKey.STREAMELEMENTS_YOUTUBE_PROFILE_IMAGE_URL
                };
        }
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
        const keys = this.getKeys(platform);

        SettingsRepository.remove(keys.id);
        SettingsRepository.remove(keys.login);
        SettingsRepository.remove(keys.displayName);
        SettingsRepository.remove(keys.profileImageUrl);
    }
}

export default new StreamElementsUserService();
