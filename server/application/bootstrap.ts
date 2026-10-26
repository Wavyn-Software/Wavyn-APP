// server/application/bootstrap.ts

import fs from "node:fs";
import path from "node:path";

import { registerCommands } from "@/server/commands/register";

import initDatabase from "@/server/database/init";

import { DATABASE_PATH } from "@/server/infrastructure/path/applicationPath";

import { registerModules } from "@/server/modules/register";

import SettingsRepository from "@/server/modules/settings/SettingsRepository";

export async function bootstrap() {
    initDatabase();

    removeLegacyChatCache();

    SettingsRepository.initializeDefaults();

    registerCommands();

    registerModules();
}

/**
 * La caché de chat antes se guardaba en SQLite; ahora está en memoria.
 */
function removeLegacyChatCache() {
    for (const suffix of ["", "-wal", "-shm"]) {
        fs.rmSync(path.join(DATABASE_PATH, `chat-cache.db${suffix}`), { force: true });
    }
}
