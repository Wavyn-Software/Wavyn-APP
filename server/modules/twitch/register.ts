// server/modules/twitch/register.ts
import ModuleManager from "@/server/core/ModuleManager";

import TwitchModule from "./TwitchModule";

export function registerTwitchModule() {
    ModuleManager.register(TwitchModule);
}
