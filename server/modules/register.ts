// server/modules/register.ts

import { registerAlertsModule } from "./alerts/register";
import { registerApplicationModule } from "./application/register";
import { registerAssetsModule } from "./assets/register";
import { registerStreamElementsModule } from "./streamelements/register";

export function registerModules() {
    registerApplicationModule();

    registerStreamElementsModule();

    registerAlertsModule();

    registerAssetsModule();
}
