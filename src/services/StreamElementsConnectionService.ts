// src/services/StreamElementsConnectionService.ts

import { apiRequest } from "@wavyn/core/lib/api";

import type { Platform } from "@wavyn/core/shared/Platform";

import type { StreamElementsChannel } from "@/shared/models/StreamElementsUser";

class StreamElementsConnectionService {
    test(platform: Platform, jwt: string) {
        return apiRequest<{ success: true; channels: StreamElementsChannel[] }>("/api/streamelements/test", {
            method: "POST",
            body: { platform, jwt },
            fallbackError: "No se pudo comprobar la conexión con StreamElements."
        });
    }

    async connect(platform: Platform, jwt: string, channelId: string) {
        await apiRequest("/api/streamelements/connect", {
            method: "POST",
            body: { platform, jwt, channelId },
            fallbackError: "No se pudo conectar con StreamElements."
        });
    }

    async disconnect(platform: Platform) {
        await apiRequest("/api/streamelements/disconnect", {
            method: "DELETE",
            body: { platform },
            fallbackError: "No se pudo desconectar StreamElements."
        });
    }
}

export default new StreamElementsConnectionService();
