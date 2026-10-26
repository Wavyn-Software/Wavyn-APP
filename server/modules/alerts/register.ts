// server/modules/alerts/register.ts
import ModuleManager from "@/server/core/ModuleManager";

import AlertsModule from "./AlertsModule";
import { registerAlertCommands } from "./commands/AlertCommands";

export function registerAlertsModule() {
    registerAlertCommands();

    ModuleManager.register(AlertsModule);
}
