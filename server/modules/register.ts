// server/modules/register.ts
import { registerApplicationModule } from "./application/register";
import { registerStreamElementsModule } from "./streamelements/register";

export function registerModules() {
    registerApplicationModule();

    registerStreamElementsModule();
}
