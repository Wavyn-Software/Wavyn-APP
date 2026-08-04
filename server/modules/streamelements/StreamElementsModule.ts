// server/modules/streamelements/StreamElementsModule.ts
import type { Lifecycle } from "@/server/core/Lifecycle";

import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsRecoveryService from "@/server/modules/streamelements/services/StreamElementsRecoveryService";

class StreamElementsModule implements Lifecycle {
    async initialize() {
        await StreamElementsRecoveryService.initialize();

        await StreamElementsRealtimeService.initialize();
    }

    async shutdown() {
        await StreamElementsRealtimeService.shutdown();
    }
}

export default new StreamElementsModule();
