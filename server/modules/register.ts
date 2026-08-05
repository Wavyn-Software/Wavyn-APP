import { registerAlertsModule } from "./alerts/register";
// server/modules/register.ts
import { registerApplicationModule } from "./application/register";
import { registerAssetsModule } from "./assets/register";
import { registerStreamElementsModule } from "./streamelements/register";
import { registerTwitchModule } from "./twitch/register";

export function registerModules() {
    registerApplicationModule();

    registerStreamElementsModule();

    registerTwitchModule();

    registerAlertsModule();

    registerAssetsModule();
}
