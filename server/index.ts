// server/index.ts

import AlertScheduler from "./alerts/AlertScheduler";
import initDatabase from "./database/init";
import SettingsService from "./services/SettingsService";

import "./websocket/server";
import "./events/register";

initDatabase();

SettingsService.initialize();

void AlertScheduler.start();
