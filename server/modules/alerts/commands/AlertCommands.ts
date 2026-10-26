// server/modules/alerts/commands/AlertCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import { CommandType } from "@/server/commands/CommandType";

import AlertService from "@/server/modules/alerts/services/AlertService";

/**
 * Las rutas de la API (otro proceso) piden aquí las acciones sobre la cola:
 * así se avisa a los paneles conectados y se despierta al scheduler.
 */
export function registerAlertCommands() {
    CommandBus.register(CommandType.AlertReplay, command => {
        const { id } = command.data as { id: string };

        if (!AlertService.replay(id)) {
            throw new Error("Alerta no encontrada.");
        }
    });

    CommandBus.register(CommandType.AlertCancel, command => {
        const { id } = command.data as { id: string };

        if (!AlertService.cancel(id)) {
            throw new Error("La alerta no existe o ya no está pendiente.");
        }
    });
}
