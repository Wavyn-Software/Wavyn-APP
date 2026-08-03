// server/services/StreamElementsApi.ts

import StreamElementsConfig from "@/config/streamElements";

import StreamElementsOAuthService from "./StreamElementsOAuthService";

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";

interface GetActivitiesOptions {
    limit?: number;

    before?: number;

    after?: number;

    origin?: string;

    types?: string[];

    mincheer?: number;

    minhost?: number;

    minsub?: number;

    mintip?: number;
}

class StreamElementsApi {
    private async request<T>(endpoint: string): Promise<T> {
        const accessToken = await StreamElementsOAuthService.getAccessToken();

        if (!accessToken) {
            throw new Error("StreamElements no está conectado.");
        }

        const response = await fetch(`${StreamElementsConfig.api}${endpoint}`, {
            headers: {
                Authorization: `OAuth ${accessToken}`
            }
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        return response.json() as Promise<T>;
    }

    async getActivities(
        channel: string,

        options?: GetActivitiesOptions
    ) {
        const params = new URLSearchParams();

        if (options?.limit !== undefined) {
            params.set("limit", String(options.limit));
        }

        if (options?.after !== undefined) {
            params.set("after", String(options.after));
        }

        if (options?.before !== undefined) {
            params.set("before", String(options.before));
        }

        if (options?.origin) {
            params.set("origin", options.origin);
        }

        if (options?.types?.length) {
            params.set("types", options.types.join(","));
        }

        if (options?.mincheer !== undefined) {
            params.set("mincheer", String(options.mincheer));
        }

        if (options?.minhost !== undefined) {
            params.set("minhost", String(options.minhost));
        }

        if (options?.minsub !== undefined) {
            params.set("minsub", String(options.minsub));
        }

        if (options?.mintip !== undefined) {
            params.set("mintip", String(options.mintip));
        }

        const query = params.toString();

        return this.request<StreamElementsActivity[]>(`/activities/${channel}${query ? `?${query}` : ""}`);
    }

    async getCurrentUser() {
        return this.request<{
            _id: string;

            username: string;

            displayName: string;

            avatar: string;

            provider: string;
        }>("/users/current");
    }
}

export default new StreamElementsApi();
