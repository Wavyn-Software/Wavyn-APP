// server/commands/handlers/StreamElementsCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import StreamElementsConnectionManager from "@/server/modules/streamelements/services/StreamElementsConnectionManager";

export function registerStreamElementsCommands() {
    CommandBus.register(CommandType.StreamElementsConnect, async () => {
        await StreamElementsConnectionManager.connect();
    });

    CommandBus.register(CommandType.StreamElementsDisconnect, () => {
        StreamElementsConnectionManager.disconnect();
    });
}
