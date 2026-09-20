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
        console.log("[StreamElementsModule] shutdown() INICIO");

        console.log("[StreamElementsModule] Llamando a StreamElementsRealtimeService.shutdown()...");

        StreamElementsRealtimeService.shutdown();

        console.log("[StreamElementsModule] StreamElementsRealtimeService.shutdown() terminó");

        console.log("[StreamElementsModule] shutdown() FIN");
    }

    async reload() {
        StreamElementsRealtimeService.reconnect();
    }
}

export default new StreamElementsModule();
