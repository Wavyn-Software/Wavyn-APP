// server/core/ModuleManager.ts

import type { Lifecycle } from "./Lifecycle";

class ModuleManager {
    private readonly modules: Lifecycle[] = [];

    private initialized = false;

    register(module: Lifecycle) {
        if (this.modules.includes(module)) {
            return;
        }

        this.modules.push(module);
    }

    async initialize() {
        if (this.initialized) {
            return;
        }

        try {
            for (const module of this.modules) {
                await module.initialize();
            }

            this.initialized = true;
        } catch (error) {
            console.error("[ModuleManager] Error inicializando módulos:", error);

            await this.shutdown();

            throw error;
        }
    }

    async shutdown() {
        if (!this.initialized && this.modules.length === 0) {
            return;
        }

        let shutdownError: unknown = null;

        for (const module of [...this.modules].reverse()) {
            try {
                await module.shutdown();
            } catch (error) {
                shutdownError ??= error;

                console.error("[ModuleManager] Error apagando módulo:", error);
            }
        }

        this.initialized = false;

        if (shutdownError) {
            throw shutdownError;
        }
    }
}

export default new ModuleManager();
