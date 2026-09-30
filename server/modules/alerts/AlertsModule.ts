// server/modules/alerts/AlertsModule.ts
import type { Lifecycle } from "@/server/core/Lifecycle";

const AlertsModule: Lifecycle = {
    async initialize() {
        // No startup required for alerts at module level currently
    },

    async shutdown() {
        // No shutdown hooks for alerts currently
    }
};

export default AlertsModule;
