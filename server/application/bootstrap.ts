// server/application/bootstrap.ts
import { registerCommands } from "@/server/commands/register";
import ModuleManager from "@/server/core/ModuleManager";
import initDatabase from "@/server/database/init";
import { registerModules } from "@/server/modules/register";
import SettingsService from "@/server/services/SettingsService";

export async function bootstrap() {
    initDatabase();

    SettingsService.initialize();

    registerCommands();

    registerModules();

    await ModuleManager.initialize();
}
