// server/modules/assets/AssetsModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

class AssetsModule implements Lifecycle {
    async initialize() {
        // no-op for now
    }

    async shutdown() {
        // no-op for now
    }
}

export default new AssetsModule();
