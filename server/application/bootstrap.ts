// server/application/bootstrap.ts
import { registerCommands } from "../commands/register";
import ModuleManager from "../core/ModuleManager";
import initDatabase from "../database/init";
import { registerModules } from "../modules/register";
import SettingsService from "../services/SettingsService";

export async function bootstrap() {
    initDatabase();

    SettingsService.initialize();

    registerCommands();

    registerModules();

    await ModuleManager.initialize();
}
