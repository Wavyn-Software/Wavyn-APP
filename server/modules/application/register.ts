import ModuleManager from "@/server/core/ModuleManager";

import ApplicationModule from "./ApplicationModule";

export function registerApplicationModule() {
    ModuleManager.register(ApplicationModule);
}
