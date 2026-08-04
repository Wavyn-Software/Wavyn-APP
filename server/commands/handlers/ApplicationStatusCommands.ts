// server/commands/handlers/ApplicationStatusCommands.ts
import CommandBus from "../CommandBus";
import { CommandType } from "../CommandType";

import StreamElementsConnectionManager from "@/server/modules/streamelements/services/StreamElementsConnectionManager";

export function registerApplicationStatusCommands() {
    CommandBus.register(CommandType.ApplicationStatusRefresh, () => {
        StreamElementsConnectionManager.refreshStatus();
    });
}
