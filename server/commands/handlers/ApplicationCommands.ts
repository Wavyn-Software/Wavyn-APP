// server/commands/handlers/ApplicationCommands.ts

import ApplicationHost from "@/server/application/ApplicationHost";

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import SettingsService from "@/server/services/SettingsService";
import { SettingsKey } from "@/shared/settings/SettingsKey";

export function registerApplicationCommands() {
    CommandBus.register(CommandType.ApplicationGetConfiguration, () => {
        return {
            autoOpenBrowser: SettingsService.get(SettingsKey.AUTO_OPEN_BROWSER) === "true"
        };
    });

    CommandBus.register(CommandType.ApplicationRestart, async () => {
        await ApplicationHost.restart();
    });

    CommandBus.register(CommandType.ApplicationShutdown, async () => {
        await ApplicationHost.stopApplication();
    });

    CommandBus.register(CommandType.ApplicationUpdate, async () => {
        return {
            success: true,
            action: "update"
        };
    });
}
