// server/modules/youtube/services/YouTubeChatDeletionService.ts

import YouTubeConfig from "@/config/youtube";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";

/**
 * Moderación del chat de YouTube mediante la API de datos (borrar y enviar mensajes).
 *
 * YouTube no notifica por el socket los mensajes eliminados y ya no se escucha
 * streamList para detectarlos: el borrado solo se refleja cuando lo hace la app.
 */
class YouTubeChatDeletionService {
    private running = false;

    private accessToken: string | null = null;

    private expiresAt: number | null = null;

    async initialize() {
        if (this.running) {
            return;
        }

        this.running = true;

        this.accessToken = StreamElementsService.getWidgetModerationAccessToken(Platform.YouTube);

        this.expiresAt = StreamElementsService.getWidgetModerationExpiresAt(Platform.YouTube);
    }

    async shutdown() {
        this.running = false;

        this.accessToken = null;
        this.expiresAt = null;
    }

    async deleteMessage(messageId: string) {
        const normalizedId = messageId.trim();

        if (!normalizedId) {
            throw new Error("El identificador del mensaje de YouTube es obligatorio.");
        }

        await this.ensureAccessToken();

        if (!this.accessToken) {
            throw new Error("Conecta YouTube desde el widget de moderación antes de borrar mensajes.");
        }

        const response = await fetch(
            `${YouTubeConfig.api}/liveChat/messages?id=${encodeURIComponent(normalizedId)}`,
            {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${this.accessToken}`
                }
            }
        );

        if (response.ok) {
            return;
        }

        const payload = (await response.json().catch(() => null)) as {
            error?: { message?: string; errors?: Array<{ reason?: string }> };
        } | null;
        const reason = payload?.error?.errors?.[0]?.reason;

        if (response.status === 403 && (reason === "insufficientPermissions" || reason === "forbidden")) {
            throw new Error(
                "YouTube rechazó el borrado. La cuenta conectada debe ser propietaria o moderadora del canal y autorizar el permiso de moderación."
            );
        }

        throw new Error(payload?.error?.message ?? `YouTube no pudo borrar el mensaje (HTTP ${response.status}).`);
    }

    /**
     * Envía un mensaje al chat en directo. La API de YouTube no tiene respuestas:
     * para responder, el mensaje empieza mencionando al autor (@nombre).
     * El chat (`liveChatId`) viene en los mensajes de YouTube que se reciben.
     */
    async sendMessage(text: string, liveChatId?: string) {
        const messageText = text.trim();

        if (!messageText) {
            throw new Error("El mensaje no puede estar vacío.");
        }

        if (messageText.length > 200) {
            throw new Error("YouTube no permite mensajes de más de 200 caracteres.");
        }

        if (!liveChatId) {
            throw new Error("No se conoce el chat en directo de YouTube de este mensaje.");
        }

        await this.ensureAccessToken();

        if (!this.accessToken) {
            throw new Error("Conecta YouTube desde el widget de moderación antes de enviar mensajes.");
        }

        const response = await fetch(`${YouTubeConfig.api}/liveChat/messages?part=snippet`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                snippet: {
                    liveChatId,
                    type: "textMessageEvent",
                    textMessageDetails: { messageText }
                }
            })
        });

        if (response.ok) {
            return;
        }

        const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;

        throw new Error(payload?.error?.message ?? `YouTube no pudo enviar el mensaje (HTTP ${response.status}).`);
    }

    private async ensureAccessToken() {
        if (!this.accessToken) {
            this.accessToken = StreamElementsService.getWidgetModerationAccessToken(Platform.YouTube);
        }

        if (!this.expiresAt) {
            this.expiresAt = StreamElementsService.getWidgetModerationExpiresAt(Platform.YouTube);
        }

        const refreshBefore = 60_000;

        if (this.accessToken && this.expiresAt && this.expiresAt > Date.now() + refreshBefore) {
            return;
        }

        const refreshToken = StreamElementsService.getWidgetModerationRefreshToken(Platform.YouTube);

        if (!refreshToken) {
            this.accessToken = null;
            return;
        }

        const response = await fetch(YouTubeConfig.oauthRefresh, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                refreshToken
            })
        });

        if (!response.ok) {
            throw new Error(`YouTube OAuth refresh failed: ${response.status} ${response.statusText}`);
        }

        const data = (await response.json()) as {
            accessToken?: string;
            expiresAt?: number;
        };

        if (!data.accessToken || !data.expiresAt) {
            throw new Error("YouTube OAuth refresh returned incomplete tokens");
        }

        this.accessToken = data.accessToken;
        this.expiresAt = data.expiresAt;

        StreamElementsService.setWidgetModerationAccessToken(Platform.YouTube, data.accessToken);

        StreamElementsService.setWidgetModerationExpiresAt(Platform.YouTube, data.expiresAt);
    }
}

export default new YouTubeChatDeletionService();
