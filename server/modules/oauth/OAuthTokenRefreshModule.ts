// server/modules/oauth/OAuthTokenRefreshModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import type { Platform } from "@/shared/platform/Platform";

import OAuthTokenService, { REFRESHABLE_PLATFORMS } from "./services/OAuthTokenService";

/** Se renueva cuando faltan menos de 5 minutos para que caduque el token. */
const REFRESH_BEFORE_MS = 5 * 60_000;

/** Cada cuánto se comprueban las caducidades. */
const CHECK_INTERVAL_MS = 60_000;

/** Tras un fallo, se espera antes de volver a intentarlo con esa plataforma. */
const RETRY_AFTER_FAILURE_MS = 5 * 60_000;

/**
 * Renueva los tokens OAuth de Twitch, Kick y YouTube antes de que caduquen,
 * para que las peticiones nunca se encuentren un token caducado.
 *
 * Se comprueba cada minuto en lugar de programar un único temporizador por token
 * porque la cuenta se puede conectar o renovar desde el proceso de Next.js
 * (callback OAuth), que escribe en la misma base de datos.
 */
class OAuthTokenRefreshModule implements Lifecycle {
    private timer: ReturnType<typeof setInterval> | null = null;
    private readonly retryAt = new Map<Platform, number>();

    initialize() {
        this.shutdown();

        void this.check();

        this.timer = setInterval(() => void this.check(), CHECK_INTERVAL_MS);
        this.timer.unref?.();
    }

    shutdown() {
        if (this.timer) clearInterval(this.timer);

        this.timer = null;
        this.retryAt.clear();
    }

    private async check() {
        await Promise.all(REFRESHABLE_PLATFORMS.map(platform => this.checkPlatform(platform)));
    }

    private async checkPlatform(platform: Platform) {
        const token = StreamElementsService.getWidgetModerationAccessToken(platform);
        const expiresAt = OAuthTokenService.getExpiresAt(platform);

        if (!token || !expiresAt || !StreamElementsService.getWidgetModerationRefreshToken(platform)) {
            return;
        }

        if (expiresAt > Date.now() + REFRESH_BEFORE_MS) {
            return;
        }

        if ((this.retryAt.get(platform) ?? 0) > Date.now()) {
            return;
        }

        try {
            await OAuthTokenService.refresh(platform, token);

            this.retryAt.delete(platform);
        } catch (error) {
            this.retryAt.set(platform, Date.now() + RETRY_AFTER_FAILURE_MS);

            console.warn(`[OAuth] ${error instanceof Error ? error.message : error}`);
        }
    }
}

export default new OAuthTokenRefreshModule();
