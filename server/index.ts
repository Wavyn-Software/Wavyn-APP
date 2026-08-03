// server/index.ts

import AlertScheduler from "./alerts/AlertScheduler";
import initDatabase from "./database/init";

import SettingsService from "./services/SettingsService";
import StartupService from "./services/StartupService";

import CommandHandler from "./commands/CommandHandler";
import CommandServer from "./commands/CommandServer";

import "./websocket/server";
import "./events/register";

async function bootstrap() {
    initDatabase();

    SettingsService.initialize();

    CommandHandler.initialize();

    CommandServer.initialize();

    await StartupService.initialize();

    await AlertScheduler.start();
}

void bootstrap();
