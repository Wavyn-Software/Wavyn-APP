// server/core/ModuleManager.ts
import type { Lifecycle } from "./Lifecycle";

class ModuleManager {
    private readonly modules: Lifecycle[] = [];

    register(module: Lifecycle) {
        this.modules.push(module);
    }

    async initialize() {
        for (const module of this.modules) {
            await module.initialize();
        }
    }

    async shutdown() {
        for (const module of [...this.modules].reverse()) {
            await module.shutdown();
        }
    }
}

export default new ModuleManager();
