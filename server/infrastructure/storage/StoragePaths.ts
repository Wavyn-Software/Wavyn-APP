// server/infrastructure/storage/StoragePaths.ts

import fs from "node:fs";
import path from "node:path";

const appDataPath = process.env.APPDATA;

if (!appDataPath) {
    throw new Error("No se ha podido determinar la carpeta AppData.");
}

export const STORAGE_PATH = path.join(appDataPath, "OBS-Stream", "Storage");

export const DATABASE_PATH = path.join(STORAGE_PATH, "database");

export const ASSETS_PATH = path.join(STORAGE_PATH, "assets");

fs.mkdirSync(DATABASE_PATH, {
    recursive: true
});

fs.mkdirSync(ASSETS_PATH, {
    recursive: true
});
