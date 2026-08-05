// server/modules/alerts/register.ts
import ModuleManager from "@/server/core/ModuleManager";

import AlertsModule from "./AlertsModule";

export function registerAlertsModule() {
    ModuleManager.register(AlertsModule);
}
