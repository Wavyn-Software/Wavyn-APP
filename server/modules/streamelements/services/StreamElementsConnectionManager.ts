// server/modules/streamelements/services/StreamElementsConnectionManager.ts

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import type { Platform } from "@/shared/platform/Platform";

import StreamElementsRealtimeService from "./StreamElementsRealtimeService";

class StreamElementsConnectionManager {
    async connect(platform: Platform) {
        await StreamElementsRealtimeService.reconnect(platform);

        ApplicationStatusService.notifyChanged();
    }

    disconnect(platform: Platform) {
        StreamElementsRealtimeService.disconnect(platform);

        ApplicationStatusService.notifyChanged();
    }

    refreshStatus() {
        ApplicationStatusService.notifyChanged();
    }
}

export default new StreamElementsConnectionManager();
