import { registerApplicationCommands } from "./handlers/ApplicationCommands";
import { registerApplicationStatusCommands } from "./handlers/ApplicationStatusCommands";

export function registerCommands() {
    registerApplicationCommands();
    registerApplicationStatusCommands();
}
