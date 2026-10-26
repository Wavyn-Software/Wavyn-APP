// server/modules/streamelements/commands/handlers/StreamElementsCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import StreamElementsConnectionManager from "@/server/modules/streamelements/services/StreamElementsConnectionManager";

import type { Platform } from "@/shared/platform/Platform";

export function registerStreamElementsCommands() {
    CommandBus.register(CommandType.StreamElementsConnect, async command => {
        const { platform } = command.data as {
            platform: Platform;
        };

        await StreamElementsConnectionManager.connect(platform);
    });

    CommandBus.register(CommandType.StreamElementsDisconnect, command => {
        const { platform } = command.data as {
            platform: Platform;
        };

        StreamElementsConnectionManager.disconnect(platform);
    });
}
