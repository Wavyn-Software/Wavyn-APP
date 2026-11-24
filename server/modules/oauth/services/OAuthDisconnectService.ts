// server/modules/oauth/services/OAuthDisconnectService.ts

import CommandClient from "@/server/commands/CommandClient";
import { CommandType } from "@/server/commands/CommandType";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";

import { PLATFORM_LABELS, type Platform } from "@/shared/platform/Platform";

/**
 * Desconecta la cuenta de una plataforma (borra sus tokens OAuth), igual que el botón de desconectar: cuando ya no se
 * puede renovar el token o le faltan permisos, en lugar de seguir fallando se pide volver a conectarla.
 *
 * Los tokens están en la base de datos compartida, así que funciona desde el proceso del servidor y desde el de Next.js;
 * el aviso a los paneles y el cierre de los eventos de la plataforma se piden al servidor por el CommandServer.
 */
class OAuthDisconnectService {
    private readonly disconnecting = new Set<Platform>();

    /**
     * Conexión rechazada antes de guardar los tokens (p. ej. sin todos los permisos): se quita la cuenta que hubiera y se
     * avisa con el toast de los paneles.
     */
    async rejectConnection(platform: Platform, reason: string): Promise<void> {
        console.warn(`[OAuth] Conexión de ${PLATFORM_LABELS[platform]} rechazada: ${reason}`);

        this.clearTokens(platform);

        await CommandClient.dispatch({ type: CommandType.ApplicationStatusRefresh }).catch(() => undefined);

        await CommandClient.dispatch({
            type: CommandType.PlatformAccountChanged,
            data: { platform, disconnectReason: reason }
        }).catch(error => console.error("[OAuth] No se pudo avisar del rechazo de la conexión:", error));
    }

    clearTokens(platform: Platform) {
        StreamElementsService.clearWidgetModerationClientId(platform);
        StreamElementsService.clearWidgetModerationAccessToken(platform);
        StreamElementsService.clearWidgetModerationRefreshToken(platform);
        StreamElementsService.clearWidgetModerationExpiresAt(platform);
    }

    /** Motivo para el aviso de los paneles: el detalle técnico (HTTP, JSON del backend...) se queda en el log. */
    private userReason(reason: string) {
        return /scope|permiso|authorization/i.test(reason)
            ? "A la cuenta le faltan permisos."
            : "La sesión ha caducado o se ha revocado y no se ha podido renovar.";
    }

    /**
     * @param userReason Motivo para el toast de los paneles. Sin indicar, uno genérico según `reason` (el detalle técnico
     * se queda en el log).
     */
    async disconnect(platform: Platform, reason: string, userReason?: string): Promise<void> {
        // Ya desconectada, o la está desconectando otra petición que ha fallado a la vez.
        if (this.disconnecting.has(platform) || !StreamElementsService.getWidgetModerationAccessToken(platform)) {
            return;
        }

        this.disconnecting.add(platform);

        try {
            console.warn(`[OAuth] Desconectando ${PLATFORM_LABELS[platform]}: ${reason} Vuelve a conectar la cuenta.`);

            this.clearTokens(platform);

            await CommandClient.dispatch({ type: CommandType.ApplicationStatusRefresh }).catch(error =>
                console.error("[OAuth] No se pudo actualizar el estado de la aplicación:", error)
            );

            await CommandClient.dispatch({
                type: CommandType.PlatformAccountChanged,
                data: { platform, disconnectReason: userReason ?? this.userReason(reason) }
            }).catch(error =>
                console.error("[OAuth] No se pudieron detener los eventos de la cuenta:", error)
            );
        } finally {
            this.disconnecting.delete(platform);
        }
    }
}

export default new OAuthDisconnectService();
