// server/infrastructure/path/appplicationPath.ts

import fs from "node:fs";
import path from "node:path";

const appDataPath = process.env.APPDATA;

if (!appDataPath) {
    throw new Error("No se ha podido determinar la carpeta AppData.");
}

export const MAIN_PATH = path.join(appDataPath, "OBS-Stream");

export const STORAGE_PATH = path.join(MAIN_PATH, "Storage");

export const DATABASE_PATH = path.join(MAIN_PATH, "Database");

export const ASSETS_PATH = path.join(STORAGE_PATH, "Assets");

fs.mkdirSync(DATABASE_PATH, {
    recursive: true
});

fs.mkdirSync(ASSETS_PATH, {
    recursive: true
});
