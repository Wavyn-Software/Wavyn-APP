// server/modules/streamelements/register.ts

import ModuleManager from "@/server/core/ModuleManager";

import StreamElementsModerationModule from "./StreamElementsModerationModule";
import StreamElementsModule from "./StreamElementsModule";

import { registerStreamElementsCommands } from "./commands/handlers/StreamElementsCommands";

export function registerStreamElementsModule() {
    registerStreamElementsCommands();

    ModuleManager.register(StreamElementsModule);
    ModuleManager.register(StreamElementsModerationModule);
}
