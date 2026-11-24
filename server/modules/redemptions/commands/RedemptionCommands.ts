// server/modules/redemptions/commands/RedemptionCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";
import type { CommandDataMap } from "@/server/commands/Command";
import RedemptionService from "@/server/modules/redemptions/RedemptionService";

/**
 * Las rutas de la API (otro proceso) piden aquí completar o rechazar un canje: así se actualizan el feed, la caché del
 * chat y los paneles conectados.
 */
export function registerRedemptionCommands() {
    CommandBus.register(CommandType.RedemptionResolve, async command => {
        const { platform, id, action } = command.data as CommandDataMap[CommandType.RedemptionResolve];

        await RedemptionService.resolve(platform, id, action);
    });
}
