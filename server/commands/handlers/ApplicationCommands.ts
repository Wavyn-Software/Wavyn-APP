// server/commands/handlers/ApplicationCommands.ts

import ApplicationHost from "@/server/application/ApplicationHost";
import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";
import SettingsService from "@/server/services/SettingsService";
import { SettingsKey } from "@/shared/settings/SettingsKey";

import CommandServer from "@/server/infrastructure/tcp/CommandServer";

export function registerApplicationCommands() {
    CommandBus.register(CommandType.ApplicationGetConfiguration, () => {
        return {
            autoStart: SettingsService.get(SettingsKey.AUTO_START) === "true",
            autoOpenBrowser: SettingsService.get(SettingsKey.AUTO_OPEN_BROWSER) === "true"
        };
    });

    CommandBus.register(CommandType.ApplicationSettingsUpdate, command => {
        CommandServer.sendToElectron(command);
    });

    CommandBus.register(CommandType.ApplicationRestart, async () => {
        await ApplicationHost.restart();
    });

    CommandBus.register(CommandType.ApplicationShutdown, async () => {
        await ApplicationHost.stopApplication();
    });

    CommandBus.register(CommandType.ApplicationUpdate, async () => {
        await ApplicationHost.update();

        return ApplicationHost.getUpdateStatus();
    });

    CommandBus.register(CommandType.ApplicationUpdateStatus, () => {
        return ApplicationHost.getUpdateStatus();
    });

    CommandBus.register(CommandType.ApplicationUpdateInstall, async () => {
        const result = await ApplicationHost.installUpdate();

        CommandServer.sendToElectron({
            type: CommandType.ApplicationUpdateInstall,
            data: {
                installerPath: result.installerPath
            }
        });

        return result;
    });

    CommandBus.register(CommandType.ApplicationStatusRefresh, () => {
        return {
            state: ApplicationHost.getUpdateStatus()
        };
    });
}
