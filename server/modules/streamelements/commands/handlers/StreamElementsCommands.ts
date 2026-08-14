// server/modules/streamelements/commands/handlers/StreamElementsCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import StreamElementsConnectionManager from "@/server/modules/streamelements/services/StreamElementsConnectionManager";

export function registerStreamElementsCommands() {
    CommandBus.register(CommandType.StreamElementsConnect, async command => {
        await StreamElementsConnectionManager.connect(command.data!.platform);
    });

    CommandBus.register(CommandType.StreamElementsDisconnect, command => {
        StreamElementsConnectionManager.disconnect(command.data!.platform);
    });
}
