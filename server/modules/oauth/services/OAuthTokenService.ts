// server/modules/oauth/services/OAuthTokenService.ts

import BackendConfig from "@/config/backend";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";

import OAuthDisconnectService from "./OAuthDisconnectService";

/** Plataformas cuyo token OAuth se renueva a través del backend de Wavyn. */
export const REFRESHABLE_PLATFORMS = [Platform.Twitch, Platform.Kick, Platform.YouTube] as const;

/** Margen con el que una petición renueva el token si el temporizador no lo ha hecho. */
const ON_DEMAND_MARGIN_MS = 60_000;

/** La renovación ha fallado: el refresh token ya no es válido y hay que volver a conectar. */
export class OAuthRefreshError extends Error {}

type RefreshResponse = {
    accessToken?: string;
    /** Twitch y Kick pueden rotar el refresh token: si viene, sustituye al anterior. */
    refreshToken?: string;
    expiresAt?: number;
};

/**
 * Tokens OAuth del widget de moderación. Los tokens se guardan en la base de
 * datos, compartida por el proceso del servidor y el de Next.js, así que
 * siempre se leen de ahí y nunca se guardan en memoria.
 */
class OAuthTokenService {
    private readonly refreshing = new Map<Platform, Promise<string>>();

    getExpiresAt(platform: Platform): number | null {
        return StreamElementsService.getWidgetModerationExpiresAt(platform) || null;
    }

    /**
     * Access token vigente (o null sin cuenta conectada). Si caduca en breve, se
     * renueva antes; normalmente ya lo ha hecho `OAuthTokenRefreshModule`.
     */
    async getAccessToken(platform: Platform): Promise<string | null> {
        const token = StreamElementsService.getWidgetModerationAccessToken(platform);

        if (!token) {
            return null;
        }

        const expiresAt = this.getExpiresAt(platform);

        if (expiresAt && expiresAt <= Date.now() + ON_DEMAND_MARGIN_MS) {
            return this.refresh(platform, token);
        }

        return token;
    }

    /**
     * Renueva el access token y guarda los tokens nuevos. Las llamadas simultáneas
     * comparten la misma renovación.
     *
     * Con `staleToken`, solo se renueva si el token guardado sigue siendo ese: si
     * otro proceso ya lo ha renovado, se usa el nuevo. Así no se gasta dos veces el
     * mismo refresh token, que Kick invalida en cuanto se usa.
     */
    refresh(platform: Platform, staleToken?: string): Promise<string> {
        const current = StreamElementsService.getWidgetModerationAccessToken(platform);

        if (staleToken && current && current !== staleToken) {
            return Promise.resolve(current);
        }

        const pending = this.refreshing.get(platform);

        if (pending) {
            return pending;
        }

        const promise = this.requestRefresh(platform).finally(() => this.refreshing.delete(platform));

        this.refreshing.set(platform, promise);

        return promise;
    }

    private async requestRefresh(platform: Platform): Promise<string> {
        const refreshToken = StreamElementsService.getWidgetModerationRefreshToken(platform);

        if (!refreshToken) {
            const message = `No hay refresh token de ${platform}: vuelve a conectar la cuenta.`;

            await OAuthDisconnectService.disconnect(platform, message);

            throw new OAuthRefreshError(message);
        }

        const response = await fetch(BackendConfig.oauthRefresh(platform), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refreshToken })
        });

        if (!response.ok) {
            const details = await response.text().catch(() => "");
            const message = `No se pudo renovar el token de ${platform} (HTTP ${response.status}). ${details}`.trim();

            // La plataforma ha rechazado el refresh token (revocado, caducado o de otra app): no se va a poder renovar.
            // Un 502/503 sin esa respuesta es del propio backend y se reintenta más tarde.
            if (response.status === 400 || response.status === 401 || details.includes("token_refresh_failed")) {
                await OAuthDisconnectService.disconnect(platform, message);
            }

            throw new OAuthRefreshError(message);
        }

        const data = (await response.json()) as RefreshResponse;

        if (!data.accessToken || !data.expiresAt) {
            throw new OAuthRefreshError(`La renovación del token de ${platform} ha devuelto datos incompletos.`);
        }

        StreamElementsService.setWidgetModerationAccessToken(platform, data.accessToken);
        StreamElementsService.setWidgetModerationExpiresAt(platform, data.expiresAt);

        if (data.refreshToken) {
            StreamElementsService.setWidgetModerationRefreshToken(platform, data.refreshToken);
        }

        console.log(`[OAuth] Token de ${platform} renovado hasta las ${new Date(data.expiresAt).toLocaleTimeString("es-ES")}.`);

        return data.accessToken;
    }
}

export default new OAuthTokenService();
