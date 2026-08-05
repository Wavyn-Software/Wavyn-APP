// server/modules/assets/register.ts
import ModuleManager from "@/server/core/ModuleManager";

import AssetsModule from "./AssetsModule";

export function registerAssetsModule() {
    ModuleManager.register(AssetsModule);
}
