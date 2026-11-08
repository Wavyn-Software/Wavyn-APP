// server/modules/kick/services/KickModerationService.ts

import KickConfig from "@/config/kick";
import OAuthTokenService from "@/server/modules/oauth/services/OAuthTokenService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";

interface KickUser {
    user_id: number;
    name: string;
    channel_id?: number;
}

const RECONNECT_MESSAGE = "La sesión de Kick ha caducado o no es válida. Vuelve a conectar la cuenta de Kick desde Wavyn.";

class KickModerationService {
    private user: KickUser | null = null;

    /** Token vigente (lo renueva `OAuthTokenRefreshModule` antes de que caduque). */
    private async getAccessToken(): Promise<string> {
        const token = await OAuthTokenService.getAccessToken(Platform.Kick).catch(() => {
            throw new Error(RECONNECT_MESSAGE);
        });

        if (!token) {
            throw new Error("Kick no está conectado. Inicia sesión con Kick desde Wavyn.");
        }

        return token;
    }

    private async refreshAccessToken(staleToken: string): Promise<string> {
        return OAuthTokenService.refresh(Platform.Kick, staleToken).catch(() => {
            throw new Error(RECONNECT_MESSAGE);
        });
    }

    private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const clientId = StreamElementsService.getWidgetModerationClientId(Platform.Kick);

        if (!clientId) {
            throw new Error("Kick no está conectado. Inicia sesión con Kick desde Wavyn.");
        }

        const send = (token: string) =>
            fetch(`${KickConfig.api}${path}`, {
                ...init,
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Client-Id": clientId,
                    ...(init.body ? { "Content-Type": "application/json" } : {}),
                    ...init.headers
                }
            });

        const token = await this.getAccessToken();
        let response = await send(token);

        // Si aun así el token no es válido (revocado o caducado antes de tiempo), se renueva y se reintenta una vez.
        if (response.status === 401) {
            response = await send(await this.refreshAccessToken(token));

            if (response.status === 401) {
                this.user = null;

                throw new Error(`${RECONNECT_MESSAGE} Si el problema continúa, acepta todos los permisos (incluido chat:write) al conectar.`);
            }
        }

        if (!response.ok) {
            throw new Error(`Error de Kick (${response.status}): ${await response.text()}`);
        }

        // Algunas peticiones devuelven 204 sin cuerpo.
        if (response.status === 204) {
            return undefined as T;
        }

        return (await response.json()) as T;
    }

    private async getUser(): Promise<KickUser> {
        if (this.user) {
            return this.user;
        }

        const result = await this.request<{ data: KickUser[] }>("/users");

        if (!result.data[0]) {
            throw new Error("No se pudo obtener la cuenta conectada de Kick.");
        }

        this.user = result.data[0];

        return this.user;
    }

    async deleteMessage(id: string) {
        await this.request(`/chat/${encodeURIComponent(id)}`, { method: "DELETE" });
    }

    /**
     * Expulsa a un usuario; con `duration`, de forma temporal.
     */
    async suspendUser(userId: string, duration?: number, reason?: string) {
        const moderator = await this.getUser();

        await this.request("/moderation/bans", {
            method: "POST",
            body: JSON.stringify({
                broadcaster_user_id: moderator.user_id,
                user_id: Number(userId),
                ...(duration ? { duration } : {}),
                ...(reason?.trim() ? { reason: reason.trim() } : {})
            })
        });
    }

    /**
     * Envía un mensaje al chat del canal; con `replyToMessageId`, como respuesta.
     * Requiere el scope chat:write.
     */
    async sendMessage(text: string, replyToMessageId?: string) {
        const content = text.trim();

        if (!content) {
            throw new Error("El mensaje no puede estar vacío.");
        }

        if (content.length > 500) {
            throw new Error("El mensaje no puede superar los 500 caracteres.");
        }

        const user = await this.getUser();

        const result = await this.request<{ data?: { is_sent?: boolean } }>("/chat", {
            method: "POST",
            body: JSON.stringify({
                content,
                type: "user",
                broadcaster_user_id: user.user_id,
                ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {})
            })
        });

        if (result?.data?.is_sent === false) {
            throw new Error("Kick no ha enviado el mensaje.");
        }
    }

    invalidateUser() {
        this.user = null;
    }
}

export default new KickModerationService();
