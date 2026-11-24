// server/modules/redemptions/register.ts

import ModuleManager from "@/server/core/ModuleManager";
import KickEventsService from "@/server/modules/kick/services/KickEventsService";

import { registerRedemptionCommands } from "./commands/RedemptionCommands";

/** Canjes de recompensas y avisos del chat de Twitch (TwitchModerationModule) y Kick (KickEventsService). */
export function registerRedemptionsModule() {
    registerRedemptionCommands();

    ModuleManager.register(KickEventsService);
}
