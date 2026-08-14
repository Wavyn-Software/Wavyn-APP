// src/services/StreamElementsConnectionService.ts

import type { Platform } from "@/shared/platform/Platform";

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
            throw new Error(result.error ?? "JWT no válido.");
        }

        return result as {
            success: true;

            user: {
                id: string;

                login: string;

                displayName: string;

                profileImageUrl: string;
            };
        };
    }

    async connect(platform: Platform, jwt: string) {
        const response = await fetch("/api/streamelements/connect", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                platform,
                jwt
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
