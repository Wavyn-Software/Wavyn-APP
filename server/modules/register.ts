// server/modules/register.ts

import ModuleManager from "@/server/core/ModuleManager";
import BackendHealthService from "@/server/services/BackendHealthService";

import { registerAlertsModule } from "./alerts/register";
import { registerApplicationModule } from "./application/register";
import { registerAssetsModule } from "./assets/register";
import { registerOAuthModule } from "./oauth/register";
import { registerRedemptionsModule } from "./redemptions/register";
import { registerStreamElementsModule } from "./streamelements/register";
import { registerTwitchModule } from "./twitch/register";
import { registerYouTubeModule } from "./youtube/register";

export function registerModules() {
    registerApplicationModule();

    // Conexión con la API de Wavyn (server-backend), en el dashboard.
    ModuleManager.register(BackendHealthService);

    registerStreamElementsModule();

    registerOAuthModule();

    registerAlertsModule();

    registerAssetsModule();

    registerTwitchModule();

    registerRedemptionsModule();

    registerYouTubeModule();
}
