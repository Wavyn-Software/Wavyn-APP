// server/modules/assets/AssetsModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

class AssetsModule implements Lifecycle {
    async initialize() {}

    async shutdown() {}
}

export default new AssetsModule();
