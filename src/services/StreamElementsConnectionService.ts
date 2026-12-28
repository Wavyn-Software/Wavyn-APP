// src/services/StreamElementsConnectionService.ts

import { apiRequest } from "@wavyn/core/lib/api";

import type { Platform } from "@wavyn/core/shared/Platform";

import { t } from "@wavyn/core/i18n";
import type { StreamElementsChannel } from "@/shared/models/StreamElementsUser";

class StreamElementsConnectionService {
    test(platform: Platform, jwt: string) {
        return apiRequest<{ success: true; channels: StreamElementsChannel[] }>("/api/streamelements/test", {
            method: "POST",
            body: { platform, jwt },
            fallbackError: t("app.streamElementsConnectionService.couldntCheckTheStreamElementsConnection")
        });
    }

    async connect(platform: Platform, jwt: string, channelId: string) {
        await apiRequest("/api/streamelements/connect", {
            method: "POST",
            body: { platform, jwt, channelId },
            fallbackError: t("app.streamElementsConnectionModal.couldntConnectToStreamElements")
        });
    }

    async disconnect(platform: Platform) {
        await apiRequest("/api/streamelements/disconnect", {
            method: "DELETE",
            body: { platform },
            fallbackError: t("app.streamElementsConnectionModal.couldntDisconnectStreamElements")
        });
    }
}

export default new StreamElementsConnectionService();
