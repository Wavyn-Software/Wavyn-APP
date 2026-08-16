// server/modules/streamelements/services/StreamElementsConnectionManager.ts

import type { Platform } from "@/shared/platform/Platform";

import StreamElementsRealtimeService from "./StreamElementsRealtimeService";

class StreamElementsConnectionManager {
    async connect(platform: Platform) {
        await StreamElementsRealtimeService.reconnect(platform);
    }

    disconnect(platform: Platform) {
        StreamElementsRealtimeService.disconnect(platform);
    }
}

export default new StreamElementsConnectionManager();
