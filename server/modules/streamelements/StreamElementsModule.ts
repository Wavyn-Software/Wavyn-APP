// server/modules/streamelements/StreamElementsModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import StreamElementsRealtimeService from "./services/StreamElementsRealtimeService";
import StreamElementsRecoveryService from "./services/StreamElementsRecoveryService";

class StreamElementsModule implements Lifecycle {
    async initialize() {
        await StreamElementsRecoveryService.initialize();

        StreamElementsRealtimeService.initialize();
    }

    async shutdown() {
        StreamElementsRealtimeService.shutdown();
    }
}

export default new StreamElementsModule();
