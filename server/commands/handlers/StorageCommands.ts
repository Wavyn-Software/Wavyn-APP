// server/commands/handlers/StorageCommands.ts

import CommandBus from "@/server/commands/CommandBus";

import { CommandType } from "@/server/commands/CommandType";

import StorageService from "@/server/services/StorageService";

export function registerStorageCommands() {
    CommandBus.register(CommandType.StorageImport, async command => {
        if (!command.data?.filePath) {
            throw new Error("No se ha especificado el archivo de importación.");
        }

        return await StorageService.import(command.data.filePath);
    });
}
