// server/modules/streamelements/StreamElementsModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import StreamElementsRealtimeService from "./services/StreamElementsRealtimeService";
import StreamElementsRecoveryService from "./services/StreamElementsRecoveryService";

class StreamElementsModule implements Lifecycle {
    async initialize() {
        StreamElementsRealtimeService.initialize();

        await StreamElementsRecoveryService.initialize();
    }

    async shutdown() {
        StreamElementsRealtimeService.shutdown();
    }

    async reload() {
        StreamElementsRealtimeService.reconnect();
    }
}

export default new StreamElementsModule();
