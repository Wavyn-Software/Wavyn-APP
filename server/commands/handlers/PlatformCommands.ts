// server/commands/handlers/PlatformCommands.ts

import CommandBus from "@/server/commands/CommandBus";
import type { CommandDataMap } from "@/server/commands/Command";
import { CommandType } from "@/server/commands/CommandType";
import KickEventsService from "@/server/modules/kick/services/KickEventsService";
import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";
import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";
import EventBus from "@/server/events/EventBus";
import ApplicationStatusService from "@/server/services/ApplicationStatusService";
import BackendHealthService from "@/server/services/BackendHealthService";

import { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

const platformsOf = (platform?: Platform) => (platform ? [platform] : Object.values(Platform));

/** Vuelve a conectar los eventos de la cuenta conectada en Wavyn (EventSub de Twitch, webhooks de Kick). */
async function restartEvents(platform: Platform) {
    if (platform === Platform.Twitch) await TwitchModerationService.restart();
    if (platform === Platform.Kick) await KickEventsService.restart();
}

/**
 * Conexiones de las plataformas: cambios de cuenta y los botones del dashboard (actualizar el estado y reconectar), de
 * cada plataforma o de todas desde la tarjeta de la aplicación.
 */
export function registerPlatformCommands() {
    // Cuenta conectada o desconectada (OAuth, o desconexión automática por permisos o token no renovable).
    CommandBus.register(CommandType.PlatformAccountChanged, async command => {
        const { platform, disconnectReason } = command.data as CommandDataMap[CommandType.PlatformAccountChanged];

        // Desconexión automática: los paneles avisan con un toast (PlatformDisconnectListener).
        if (disconnectReason) {
            EventBus.publish({ type: MessageType.PlatformDisconnected, data: { platform, reason: disconnectReason } });
        }

        await restartEvents(platform);
    });

    // Reconectar: corta y vuelve a conectar StreamElements (recuperando al conectar las actividades perdidas) y los eventos.
    CommandBus.register(CommandType.PlatformReconnect, async command => {
        const { platform } = (command.data ?? {}) as CommandDataMap[CommandType.PlatformReconnect];

        // Tarjeta de la aplicación: también la API de Wavyn.
        if (!platform) void BackendHealthService.check();

        await Promise.all(
            platformsOf(platform).map(async current => {
                StreamElementsRealtimeService.reconnect(current, { recover: true });

                await restartEvents(current);
            })
        );

        ApplicationStatusService.notifyChanged();
    });

    // Actualizar estado: comprueba las conexiones sin cortar las que funcionan; solo arranca las que estén paradas.
    CommandBus.register(CommandType.PlatformCheck, async command => {
        const { platform } = (command.data ?? {}) as CommandDataMap[CommandType.PlatformCheck];

        await Promise.all([
            // Tarjeta de la aplicación: también la API de Wavyn.
            ...(platform ? [] : [BackendHealthService.check()]),
            ...platformsOf(platform).map(async current => {
                StreamElementsRealtimeService.ensureConnected(current);

                if (current === Platform.Twitch) await TwitchModerationService.checkStatus();
                if (current === Platform.Kick) await KickEventsService.checkStatus();
            })
        ]);

        ApplicationStatusService.notifyChanged();
    });
}
