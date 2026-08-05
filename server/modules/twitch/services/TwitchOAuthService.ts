// server/modules/twitch/services/TwitchOAuthService.ts

import TwitchConfig from "@/config/twitch";
import SettingsRepository from "@/server/repositories/SettingsRepository";
import { SettingsKey } from "@/shared/settings/SettingsKey";
import type { SettingsKey as SettingsKeyType } from "@/shared/settings/SettingsKey";

import type { TwitchUser } from "@/shared/models/TwitchUser";
import type { UserProfile } from "@/shared/models/UserProfile";

import OAuthService from "@/server/services/oauth/OAuthService";
import type { StoredOAuthToken } from "@/server/services/oauth/OAuthTypes";

import TwitchApi from "./TwitchApi";

export interface TwitchTokenResponse {
    access_token: string;

    refresh_token: string;

    expires_in: number;

    scope: string[];

    token_type: string;
}

class TwitchOAuthService extends OAuthService {
    protected getConfig() {
        return {
            clientId: TwitchConfig.clientId,

            clientSecret: TwitchConfig.clientSecret,

            redirectUri: TwitchConfig.redirectUri,

            authorizeUrl: "https://id.twitch.tv/oauth2/authorize",

            tokenUrl: "https://id.twitch.tv/oauth2/token"
        };
    }

    protected getScopes() {
        return TwitchConfig.scopes;
    }

    protected exchangeCode(code: string) {
        return this.requestAccessToken<TwitchTokenResponse>(code);
    }

    protected refresh(refreshToken: string) {
        return this.requestRefreshToken<TwitchTokenResponse>(refreshToken);
    }

    protected saveToken(token: TwitchTokenResponse) {
        SettingsRepository.set("twitch.access_token", token.access_token);

        if (token.refresh_token) {
            SettingsRepository.set("twitch.refresh_token", token.refresh_token);
        }

        SettingsRepository.set("twitch.expires_at", String(Date.now() + token.expires_in * 1000));
    }

    protected getStoredToken(): StoredOAuthToken {
        return {
            accessToken: SettingsRepository.get("twitch.access_token"),

            refreshToken: SettingsRepository.get("twitch.refresh_token"),

            expiresAt: Number(SettingsRepository.get("twitch.expires_at") ?? "0")
        };
    }

    saveUser(user: TwitchUser) {
        SettingsRepository.set("twitch.user_id", user.id);

        SettingsRepository.set("twitch.login", user.login);

        SettingsRepository.set("twitch.display_name", user.display_name);

        SettingsRepository.set("twitch.broadcaster_type", user.broadcaster_type);

        SettingsRepository.set("twitch.profile_image_url", user.profile_image_url);
    }

    getUser(): UserProfile | null {
        const id = SettingsRepository.get("twitch.user_id");
        const login = SettingsRepository.get("twitch.login");
        const displayName = SettingsRepository.get("twitch.display_name");
        const broadcasterType = SettingsRepository.get("twitch.broadcaster_type");
        const profileImageUrl = SettingsRepository.get("twitch.profile_image_url");

        if (!id || !login || !displayName) {
            return null;
        }

        return {
            id,
            login,
            displayName,
            broadcasterType: broadcasterType ?? "",
            profileImageUrl: profileImageUrl ?? ""
        };
    }

    disconnect() {
        const keys: SettingsKeyType[] = [
            SettingsKey.TWITCH_ACCESS_TOKEN,
            SettingsKey.TWITCH_REFRESH_TOKEN,
            SettingsKey.TWITCH_EXPIRES_AT,
            SettingsKey.TWITCH_USER_ID,
            SettingsKey.TWITCH_LOGIN,
            SettingsKey.TWITCH_DISPLAY_NAME,
            SettingsKey.TWITCH_BROADCASTER_TYPE,
            SettingsKey.TWITCH_PROFILE_IMAGE_URL
        ];

        for (const key of keys) {
            SettingsRepository.remove(key);
        }
    }

    async synchronizeUser() {
        const user = await TwitchApi.getCurrentUser();

        this.saveUser(user);
    }
}

export default new TwitchOAuthService();
