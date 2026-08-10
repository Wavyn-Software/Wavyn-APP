// server/application/bootstrap.ts

import { registerCommands } from "@/server/commands/register";
import initDatabase from "@/server/database/init";
import { registerModules } from "@/server/modules/register";
import SettingsService from "@/server/services/SettingsService";

export async function bootstrap() {
    initDatabase();

    SettingsService.initialize();

    registerCommands();

    registerModules();
}
