// server/modules/streamelements/register.ts

import ModuleManager from "@/server/core/ModuleManager";

import StreamElementsModule from "./StreamElementsModule";

import { registerStreamElementsCommands } from "./commands/handlers/StreamElementsCommands";

export function registerStreamElementsModule() {
    registerStreamElementsCommands();

    ModuleManager.register(StreamElementsModule);
}
