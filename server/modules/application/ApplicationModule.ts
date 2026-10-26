// server/modules/application/ApplicationModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import WebSocketModule from "@/server/infrastructure/websocket/server";

class ApplicationModule implements Lifecycle {
    async initialize() {
        await WebSocketModule.initialize();
    }

    async shutdown() {
        await WebSocketModule.shutdown();
    }
}

export default new ApplicationModule();
