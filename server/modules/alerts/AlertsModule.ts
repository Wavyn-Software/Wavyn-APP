// server/modules/alerts/AlertsModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import AlertScheduler from "@/server/modules/alerts/AlertScheduler";

const AlertsModule: Lifecycle = {
    async initialize() {
        await AlertScheduler.initialize();
    },

    async shutdown() {
        await AlertScheduler.shutdown();
    }
};

export default AlertsModule;
