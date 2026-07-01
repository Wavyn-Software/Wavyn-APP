import initDatabase from "./database/init";

initDatabase();

import "./websocket/server";

import SettingsRepository from "./repositories/SettingsRepository";

SettingsRepository.set("follow.title", "Nuevo Follow");

console.log(SettingsRepository.get("follow.title"));
