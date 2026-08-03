// server/services/TwitchOAuthService.ts

import crypto from "node:crypto";

import TwitchConfig from "@/config/twitch";
import SettingsRepository from "@/server/repositories/SettingsRepository";
import type { TwitchProfile } from "@/shared/models/TwitchProfile";
import type { TwitchUser } from "@/shared/models/TwitchUser";

export interface TwitchTokenResponse {
    access_token: string;

    refresh_token: string;

    expires_in: number;

    scope: string[];

    token_type: string;
}

class TwitchOAuthService {
    createState() {
        return crypto.randomUUID();
    }

    buildLoginUrl(state: string) {
        const params = new URLSearchParams({
            client_id: TwitchConfig.clientId,

            redirect_uri: TwitchConfig.redirectUri,

            response_type: "code",

            scope: TwitchConfig.scopes.join(" "),

            state
        });

        return `https://id.twitch.tv/oauth2/authorize?${params.toString()}`;
    }

    async exchangeCode(code: string): Promise<TwitchTokenResponse> {
        const response = await fetch("https://id.twitch.tv/oauth2/token", {
            method: "POST",

            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },

            body: new URLSearchParams({
                client_id: TwitchConfig.clientId,

                client_secret: TwitchConfig.clientSecret,

                code,

                grant_type: "authorization_code",

                redirect_uri: TwitchConfig.redirectUri
            })
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        return response.json() as Promise<TwitchTokenResponse>;
    }

    async refresh(refreshToken: string): Promise<TwitchTokenResponse> {
        const response = await fetch("https://id.twitch.tv/oauth2/token", {
            method: "POST",

            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },

            body: new URLSearchParams({
                client_id: TwitchConfig.clientId,

                client_secret: TwitchConfig.clientSecret,

                grant_type: "refresh_token",

                refresh_token: refreshToken
            })
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        return response.json() as Promise<TwitchTokenResponse>;
    }

    saveToken(token: TwitchTokenResponse) {
        SettingsRepository.set("twitch.access_token", token.access_token);

        if (token.refresh_token) {
            SettingsRepository.set("twitch.refresh_token", token.refresh_token);
        }

        SettingsRepository.set("twitch.expires_at", String(Date.now() + token.expires_in * 1000));
    }

    getStoredToken() {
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

    async getAccessToken(): Promise<string | null> {
        const stored = this.getStoredToken();

        if (!stored.accessToken || !stored.refreshToken) {
            return null;
        }

        /*
         * Renovamos el token si caduca en menos de 5 minutos.
         */
        if (Date.now() >= stored.expiresAt - 5 * 60 * 1000) {
            const refreshed = await this.refresh(stored.refreshToken);

            this.saveToken(refreshed);

            return refreshed.access_token;
        }

        return stored.accessToken;
    }

    isAuthenticated() {
        const stored = this.getStoredToken();

        return !!stored.accessToken && !!stored.refreshToken;
    }

    getUser(): TwitchProfile | null {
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
        const keys = [
            "twitch.access_token",
            "twitch.refresh_token",
            "twitch.expires_at",
            "twitch.user_id",
            "twitch.login",
            "twitch.display_name",
            "twitch.broadcaster_type",
            "twitch.profile_image_url"
        ];

        for (const key of keys) {
            SettingsRepository.remove(key);
        }
    }
}

export default new TwitchOAuthService();
