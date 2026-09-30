// server/services/oauth/OAuthService.ts

import crypto from "node:crypto";

import type { CompleteAuthenticationOptions, OAuthConfig, OAuthTokenResponse, StoredOAuthToken } from "./OAuthTypes";

abstract class OAuthService {
    createState() {
        return crypto.randomUUID();
    }

    protected validateState(state: string | null, expectedState: string | undefined) {
        if (!state || state !== expectedState) {
            throw new Error("Invalid OAuth state");
        }
    }

    protected abstract exchangeCode(code: string): Promise<OAuthTokenResponse>;

    protected abstract saveToken(token: OAuthTokenResponse): void;

    protected abstract refresh(refreshToken: string): Promise<OAuthTokenResponse>;

    async completeAuthentication({ code, state, expectedState }: CompleteAuthenticationOptions) {
        if (!code) {
            throw new Error("Missing authorization code");
        }

        this.validateState(state, expectedState);

        const token = await this.exchangeCode(code);

        this.saveToken(token);

        return token;
    }

    protected abstract getStoredToken(): StoredOAuthToken;

    async getAccessToken(): Promise<string | null> {
        const stored = this.getStoredToken();

        if (!stored.accessToken || !stored.refreshToken) {
            return null;
        }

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

    protected async requestToken<T extends OAuthTokenResponse>(url: string, body: URLSearchParams): Promise<T> {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        return response.json() as Promise<T>;
    }

    protected abstract getScopes(): string[];

    buildLoginUrl(state: string) {
        const config = this.getConfig();

        const params = new URLSearchParams({
            client_id: config.clientId,
            redirect_uri: config.redirectUri,
            response_type: "code",
            scope: this.getScopes().join(" "),
            state
        });

        return `${config.authorizeUrl}?${params.toString()}`;
    }

    protected abstract getConfig(): OAuthConfig;

    protected async requestAccessToken<T extends OAuthTokenResponse>(code: string): Promise<T> {
        const config = this.getConfig();

        return this.requestToken<T>(
            config.tokenUrl,
            new URLSearchParams({
                client_id: config.clientId,
                client_secret: config.clientSecret,
                code,
                grant_type: "authorization_code",
                redirect_uri: config.redirectUri
            })
        );
    }

    protected async requestRefreshToken<T extends OAuthTokenResponse>(refreshToken: string): Promise<T> {
        const config = this.getConfig();

        return this.requestToken<T>(
            config.tokenUrl,
            new URLSearchParams({
                client_id: config.clientId,
                client_secret: config.clientSecret,
                grant_type: "refresh_token",
                refresh_token: refreshToken
            })
        );
    }
}

export default OAuthService;
