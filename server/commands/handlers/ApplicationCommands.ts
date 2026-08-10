// server/commands/handlers/ApplicationCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import ApplicationHost from "@/server/application/ApplicationHost";

export function registerApplicationCommands() {
    CommandBus.register(CommandType.ApplicationRestart, async () => {
        await ApplicationHost.restart();
    });

    CommandBus.register(CommandType.ApplicationShutdown, async () => {
        await ApplicationHost.stopApplication();
    });
}
