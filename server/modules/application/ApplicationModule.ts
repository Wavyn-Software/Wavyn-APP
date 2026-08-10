// server/modules/application/ApplicationModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import AlertScheduler from "@/server/alerts/AlertScheduler";
import WebSocketModule from "@/server/infrastructure/websocket/server";

class ApplicationModule implements Lifecycle {
    async initialize() {
        await WebSocketModule.initialize();

        await AlertScheduler.initialize();
    }

    async shutdown() {
        await AlertScheduler.shutdown();

        await WebSocketModule.shutdown();
    }
}

export default new ApplicationModule();
