// src/server/modules/twitch/register.ts

import ModuleManager from "@/server/core/ModuleManager";
import TwitchModerationModule from "./TwitchModerationModule";

export function registerTwitchModule(): void {
    ModuleManager.register(TwitchModerationModule);
}
