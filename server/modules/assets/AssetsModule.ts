// server/modules/assets/AssetsModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

class AssetsModule implements Lifecycle {
    async initialize() {
        console.log("[AssetsModule] initialize()");
    }

    async shutdown() {
        console.log("[AssetsModule] shutdown() INICIO");
        console.log("[AssetsModule] shutdown() FIN");
    }
}

export default new AssetsModule();
