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

        console.log(`[ModuleManager] Cerrando ${this.modules.length} módulos...`);

        for (const [index, module] of [...this.modules].reverse().entries()) {
            const moduleName = module.constructor?.name ?? "UnknownModule";

            console.log(`[ModuleManager] ⏳ Cerrando módulo ${index + 1}/${this.modules.length}: ${moduleName}`);

            try {
                await module.shutdown();

                console.log(`[ModuleManager] ← shutdown() resolvió para ${moduleName}`);

                console.log(`[ModuleManager] ✅ ${moduleName} cerrado.`);
            } catch (error) {
                shutdownError ??= error;

                console.error(`[ModuleManager] ❌ Error apagando ${moduleName}:`, error);
            }
        }

        this.initialized = false;

        if (shutdownError) {
            throw shutdownError;
        }

        console.log("[ModuleManager] ✅ Todos los módulos cerrados.");
    }
}

export default new ModuleManager();
