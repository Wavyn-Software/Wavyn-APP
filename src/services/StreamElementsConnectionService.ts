// src/services/StreamElementsConnectionService.ts

import type { Platform } from "@/shared/platform/Platform";

import type { StreamElementsChannel } from "@/shared/models/StreamElementsUser";

class StreamElementsConnectionService {
    async test(platform: Platform, jwt: string) {
        const response = await fetch("/api/streamelements/test", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                platform,
                jwt
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error ?? "No se pudo comprobar la conexión con StreamElements.");
        }

        return result as {
            success: true;

            channels: StreamElementsChannel[];
        };
    }

    async connect(platform: Platform, jwt: string, channelId: string) {
        const response = await fetch("/api/streamelements/connect", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                platform,
                jwt,
                channelId
            })
        });

        if (!response.ok) {
            const error = (await response.json()) as {
                error?: string;
            };

            throw new Error(error.error ?? "No se pudo conectar con StreamElements.");
        }
    }

    async disconnect(platform: Platform) {
        const response = await fetch("/api/streamelements/disconnect", {
            method: "DELETE",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                platform
            })
        });

        if (!response.ok) {
            const error = (await response.json()) as {
                error?: string;
            };

            throw new Error(error.error ?? "No se pudo desconectar StreamElements.");
        }
    }
}

export default new StreamElementsConnectionService();
