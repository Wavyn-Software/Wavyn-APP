// server/modules/streamelements/commands/StreamElementsCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";

import type { Platform } from "@/shared/platform/Platform";

export function registerStreamElementsCommands() {
    CommandBus.register(CommandType.StreamElementsConnect, async command => {
        const { platform } = command.data as {
            platform: Platform;
        };

        await StreamElementsRealtimeService.reconnect(platform);
    });

    CommandBus.register(CommandType.StreamElementsDisconnect, command => {
        const { platform } = command.data as {
            platform: Platform;
        };

        StreamElementsRealtimeService.disconnect(platform);
    });
}
