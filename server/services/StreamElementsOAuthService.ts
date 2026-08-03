// server/services/StreamElementsOAuthService.ts

import StreamElementsConfig from "@/config/streamElements";
import SettingsRepository from "@/server/repositories/SettingsRepository";
import OAuthService from "./oauth/OAuthService";
import type { StoredOAuthToken } from "./oauth/OAuthTypes";

export interface StreamElementsTokenResponse {
    access_token: string;

    refresh_token: string;

    expires_in: number;

    token_type: string;

    scope: string;
}

class StreamElementsOAuthService extends OAuthService {
    protected getConfig() {
        return StreamElementsConfig.oauth;
    }

    protected getScopes() {
        return StreamElementsConfig.oauth.scopes;
    }

    async exchangeCode(code: string) {
        return this.requestAccessToken<StreamElementsTokenResponse>(code);
    }

    async refresh(refreshToken: string) {
        return this.requestRefreshToken<StreamElementsTokenResponse>(refreshToken);
    }

    protected saveToken(token: StreamElementsTokenResponse) {
        SettingsRepository.set("streamelements.access_token", token.access_token);

        if (token.refresh_token) {
            SettingsRepository.set("streamelements.refresh_token", token.refresh_token);
        }

        SettingsRepository.set("streamelements.expires_at", String(Date.now() + token.expires_in * 1000));
    }

    protected getStoredToken(): StoredOAuthToken {
        return {
            accessToken: SettingsRepository.get("streamelements.access_token"),

            refreshToken: SettingsRepository.get("streamelements.refresh_token"),

            expiresAt: Number(SettingsRepository.get("streamelements.expires_at") ?? "0")
        };
    }

    disconnect() {
        const keys = ["streamelements.access_token", "streamelements.refresh_token", "streamelements.expires_at"];

        for (const key of keys) {
            SettingsRepository.remove(key);
        }
    }
}

export default new StreamElementsOAuthService();
