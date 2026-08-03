// server/services/StreamElementsUserService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";

import type { UserProfile } from "@/shared/models/UserProfile";

import ApplicationStatusService from "./ApplicationStatusService";

class StreamElementsUserService {
    get(): UserProfile | null {
        const id = SettingsRepository.get("streamelements.user_id");
        const login = SettingsRepository.get("streamelements.login");
        const displayName = SettingsRepository.get("streamelements.display_name");
        const profileImageUrl = SettingsRepository.get("streamelements.profile_image_url");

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
        SettingsRepository.set("streamelements.user_id", user.id);

        SettingsRepository.set("streamelements.login", user.login);

        SettingsRepository.set("streamelements.display_name", user.displayName);

        SettingsRepository.set("streamelements.profile_image_url", user.profileImageUrl);

        ApplicationStatusService.notifyChanged();
    }

    clear() {
        const keys = [
            "streamelements.user_id",
            "streamelements.login",
            "streamelements.display_name",
            "streamelements.profile_image_url"
        ];

        for (const key of keys) {
            SettingsRepository.remove(key);
        }

        ApplicationStatusService.notifyChanged();
    }
}

export default new StreamElementsUserService();
