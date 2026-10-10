// src/server/modules/twitch/TwitchModerationModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";
import TwitchModerationService from "./services/TwitchModerationService";

class TwitchModerationModule implements Lifecycle {
    async initialize(): Promise<void> {
        await TwitchModerationService.initialize();
    }

    async shutdown(): Promise<void> {
        await TwitchModerationService.shutdown();
    }
}

export default new TwitchModerationModule();
