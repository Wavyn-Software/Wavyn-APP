// server/index.ts

import AlertScheduler from "./alerts/AlertScheduler";
import initDatabase from "./database/init";

import SettingsService from "./services/SettingsService";
import StartupService from "./services/StartupService";

import "./websocket/server";
import "./events/register";

async function bootstrap() {
    initDatabase();

    SettingsService.initialize();

    await StartupService.initialize();

    await AlertScheduler.start();
}

void bootstrap();
