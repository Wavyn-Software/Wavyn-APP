// server/commands/register.ts

import { registerApplicationCommands } from "./handlers/ApplicationCommands";

import { registerApplicationStatusCommands } from "./handlers/ApplicationStatusCommands";

import { registerStorageCommands } from "./handlers/StorageCommands";

export function registerCommands() {
    registerApplicationCommands();

    registerApplicationStatusCommands();

    registerStorageCommands();
}
