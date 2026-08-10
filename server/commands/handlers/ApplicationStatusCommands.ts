// server/commands/handlers/ApplicationStatusCommands.ts

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

export function registerApplicationStatusCommands() {
    CommandBus.register(CommandType.ApplicationStatusRefresh, () => {
        ApplicationStatusService.notifyChanged();
    });
}
