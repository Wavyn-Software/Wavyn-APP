// server/services/oauth/OAuthTypes.ts

export interface OAuthTokenResponse {
    access_token: string;

    refresh_token: string;

    expires_in: number;

    token_type: string;

    scope?: string | string[];
}

export interface CompleteAuthenticationOptions {
    code: string | null;

    state: string | null;

    expectedState: string | undefined;
}

export interface StoredOAuthToken {
    accessToken: string | null;

    refreshToken: string | null;

    expiresAt: number;
}

export interface OAuthConfig {
    clientId: string;

    clientSecret: string;

    redirectUri: string;

    authorizeUrl: string;

    tokenUrl: string;
}
