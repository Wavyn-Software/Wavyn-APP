// server/commands/handlers/ApplicationCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

export function registerApplicationCommands() {
    CommandBus.register(CommandType.ApplicationRestart, async () => {
        throw new Error("ApplicationRestart no implementado.");
    });

    CommandBus.register(CommandType.ApplicationShutdown, async () => {
        throw new Error("ApplicationShutdown no implementado.");
    });
}
