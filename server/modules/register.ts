// server/modules/register.ts

import { registerAlertsModule } from "./alerts/register";
import { registerApplicationModule } from "./application/register";
import { registerAssetsModule } from "./assets/register";
import { registerOAuthModule } from "./oauth/register";
import { registerStreamElementsModule } from "./streamelements/register";
import { registerTwitchModule } from "./twitch/register";
import { registerYouTubeModule } from "./youtube/register";

export function registerModules() {
    registerApplicationModule();

    registerStreamElementsModule();

    registerOAuthModule();

    registerAlertsModule();

    registerAssetsModule();

    registerTwitchModule();

    registerYouTubeModule();
}
