// server/modules/twitch/TwitchModule.ts
import type { Lifecycle } from "@/server/core/Lifecycle";

const TwitchModule: Lifecycle = {
    async initialize() {
        // Module-level initialization (none required for now)
    },

    async shutdown() {
        // Module-level shutdown (none required for now)
    }
};

export default TwitchModule;
