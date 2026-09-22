// server/application/bootstrap.ts

import { registerCommands } from "@/server/commands/register";

import initDatabase from "@/server/database/init";

import { registerModules } from "@/server/modules/register";

import SettingsService from "@/server/services/SettingsService";

import ChatCache from "@/server/cache/ChatCache";

import "@/server/events/register";

export async function bootstrap() {
    initDatabase();

    ChatCache.clear();

    SettingsService.initialize();

    registerCommands();

    registerModules();
}
