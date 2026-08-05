// server/modules/twitch/services/TwitchApi.ts

import TwitchConfig from "@/config/twitch";

import TwitchOAuthService from "./TwitchOAuthService";

import type { TwitchUser } from "@/shared/models/TwitchUser";

class TwitchApi {
    private async request<T>(
        method: string,

        endpoint: string,

        body?: unknown
    ): Promise<T> {
        const accessToken = await TwitchOAuthService.getAccessToken();

        if (!accessToken) {
            throw new Error("Twitch no está conectado.");
        }

        const response = await fetch(`https://api.twitch.tv/helix${endpoint}`, {
            method,

            headers: {
                Authorization: `Bearer ${accessToken}`,

                "Client-Id": TwitchConfig.clientId,

                "Content-Type": "application/json"
            },

            body: body ? JSON.stringify(body) : undefined
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        if (response.status === 204) {
            return undefined as T;
        }

        return response.json() as Promise<T>;
    }

    async get<T>(endpoint: string) {
        return this.request<T>("GET", endpoint);
    }

    async post<T>(endpoint: string, body: unknown) {
        return this.request<T>("POST", endpoint, body);
    }

    async delete<T>(endpoint: string) {
        return this.request<T>("DELETE", endpoint);
    }

    async getCurrentUser(): Promise<TwitchUser> {
        const response = await this.get<{
            data: TwitchUser[];
        }>("/users");

        if (response.data.length === 0) {
            throw new Error("User not found.");
        }

        return response.data[0];
    }

    async getFollowers(broadcasterId: string) {
        return this.get<{
            data: Array<{
                user_id: string;

                user_login: string;

                user_name: string;

                followed_at: string;
            }>;
        }>(`/channels/followers?broadcaster_id=${broadcasterId}&first=100`);
    }

    async getSubscriptions(broadcasterId: string) {
        return this.get<{
            data: Array<{
                broadcaster_id: string;

                broadcaster_login: string;

                broadcaster_name: string;

                gifter_id: string | null;

                gifter_login: string | null;

                gifter_name: string | null;

                is_gift: boolean;

                tier: string;

                plan_name: string;

                user_id: string;

                user_login: string;

                user_name: string;
            }>;
        }>(`/subscriptions?broadcaster_id=${broadcasterId}`);
    }
}

export default new TwitchApi();
