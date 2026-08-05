// server/commands/handlers/ApplicationStatusCommands.ts
import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import StreamElementsConnectionManager from "@/server/modules/streamelements/services/StreamElementsConnectionManager";

export function registerApplicationStatusCommands() {
    CommandBus.register(CommandType.ApplicationStatusRefresh, () => {
        StreamElementsConnectionManager.refreshStatus();
    });
}
