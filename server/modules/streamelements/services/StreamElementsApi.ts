// server/modules/streamelements/services/StreamElementsApi.ts

import StreamElementsConfig from "@/config/streamElements";

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import type { StreamElementsUser } from "@/shared/models/StreamElementsUser";

import type { Platform } from "@/shared/platform/Platform";
import StreamElementsJwtService from "./StreamElementsJwtService";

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
    private async request<T>(endpoint: string, platform: Platform, jwt?: string): Promise<T> {
        const token = jwt ?? StreamElementsJwtService.get(platform);

        if (!token) {
            throw new Error(`StreamElements JWT de ${platform} no configurado.`);
        }

        const response = await fetch(`${StreamElementsConfig.api}${endpoint}`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        return response.json() as Promise<T>;
    }

    async getActivities(platform: Platform, channel: string, options?: GetActivitiesOptions): Promise<StreamElementsActivity[]> {
        const params = new URLSearchParams();

        if (options?.limit !== undefined) {
            params.set("limit", String(options.limit));
        }

        // La API solo acepta fechas ISO (con milisegundos responde 400).
        if (options?.after !== undefined) {
            params.set("after", new Date(options.after).toISOString());
        }

        if (options?.before !== undefined) {
            params.set("before", new Date(options.before).toISOString());
        }

        if (options?.origin) {
            params.set("origin", options.origin);
        }

        // Un parámetro por tipo: separados por comas la API no devuelve nada.
        for (const type of options?.types ?? []) {
            params.append("types", type);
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

        return this.request<StreamElementsActivity[]>(`/activities/${channel}${query ? `?${query}` : ""}`, platform);
    }

    async getCurrentUser(platform: Platform, jwt?: string): Promise<StreamElementsUser> {
        return this.request<StreamElementsUser>("/users/current", platform, jwt);
    }

    async testConnection(platform: Platform, jwt: string) {
        const user = await this.getCurrentUser(platform, jwt);

        const channels = user.channels.filter(channel => channel.provider === platform);

        console.log(`StreamElementsApi.testConnection: ${platform} user ${user.username} has ${channels.length} channels.`);

        if (channels.length === 0) {
            throw new Error(`Este JWT no tiene ningún canal de ${platform}.`);
        }

        return {
            user,
            channels
        };
    }
}

export default new StreamElementsApi();
