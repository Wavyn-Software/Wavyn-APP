// server/index.ts
import initDatabase from "./database/init";
import SettingsService from "./services/SettingsService";
import AlertScheduler from "./alerts/AlertScheduler";
import "./websocket/server";
import "./events/register";

initDatabase();

SettingsService.initialize();

const scheduler = new AlertScheduler();

scheduler.start();
