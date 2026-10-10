// src/server/modules/twitch/services/TwitchModerationService.ts

import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";

const TWITCH_API_URL = "https://api.twitch.tv/helix";

type TwitchUser = {
    id: string;
    login: string;
    display_name: string;
};

type TwitchApiError = {
    status?: number;
    message?: string;
};

type TwitchApiResponse<T> = {
    data: T[];
};

type TwitchBanResponse = {
    user_id: string;
    user_login: string;
    user_name: string;
    expires_at: string;
};

class TwitchModerationService {
    private user: TwitchUser | null = null;

    private getAccessToken(): string {
        const token = StreamElementsService.getWidgetModerationAccessToken(Platform.Twitch);

        if (!token) {
            throw new Error("Twitch no está conectado. Inicia sesión con Twitch desde Wavyn.");
        }

        return token;
    }

    private async request<T>(endpoint: string, init: RequestInit = {}): Promise<T> {
        const accessToken = this.getAccessToken();

        const response = await fetch(`${TWITCH_API_URL}${endpoint}`, {
            ...init,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Client-Id": this.getClientId(),
                ...(init.body ? { "Content-Type": "application/json" } : {}),
                ...init.headers
            }
        });

        if (!response.ok) {
            let details = "";

            try {
                const body = (await response.json()) as TwitchApiError;
                details = body.message ?? "";
            } catch {
                // La respuesta de error puede no contener JSON.
            }

            if (response.status === 401) {
                this.user = null;

                throw new Error("El token de Twitch ha caducado o no es válido. Vuelve a conectar la cuenta.");
            }

            if (response.status === 403) {
                throw new Error(
                    `Twitch ha denegado la acción. Comprueba los permisos OAuth y los permisos de moderación.${details ? ` ${details}` : ""}`
                );
            }

            throw new Error(`Error de Twitch (${response.status}): ${details || response.statusText}`);
        }

        // Algunas peticiones de Twitch devuelven 204 sin cuerpo.
        if (response.status === 204) {
            return undefined as T;
        }

        return (await response.json()) as T;
    }

    private getClientId(): string {
        // Debe ser el mismo Client ID de la aplicación OAuth registrada en Twitch.
        const clientId = StreamElementsService.getWidgetModerationClientId(Platform.Twitch);

        if (!clientId) {
            throw new Error("No se ha podido obtener el Client ID de Twitch. Vuelve a conectar la cuenta.");
        }

        return clientId;
    }

    private async getAuthenticatedUser(): Promise<TwitchUser> {
        if (this.user) {
            return this.user;
        }

        const response = await this.request<TwitchApiResponse<TwitchUser>>("/users");

        const user = response.data[0];

        if (!user) {
            throw new Error("No se ha podido obtener el usuario autenticado de Twitch.");
        }

        this.user = user;

        return user;
    }

    async initialize(): Promise<void> {
        this.user = null;

        // No bloqueamos el arranque de Wavyn si Twitch no está conectado.
        try {
            if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Twitch)) {
                return;
            }

            await this.getAuthenticatedUser();

            console.log("[TwitchModeration] Cuenta de Twitch preparada.");
        } catch (error) {
            this.user = null;

            console.error("[TwitchModeration] No se pudo preparar la cuenta:", error);
        }
    }

    async shutdown(): Promise<void> {
        this.user = null;
    }

    async deleteMessage(messageId: string): Promise<void> {
        if (!messageId.trim()) {
            throw new Error("El identificador del mensaje es obligatorio.");
        }

        const user = await this.getAuthenticatedUser();

        const params = new URLSearchParams({
            broadcaster_id: user.id,
            moderator_id: user.id,
            message_id: messageId
        });

        const response = await this.request<void>(`/moderation/chat?${params.toString()}`, { method: "DELETE" });
    }

    async timeoutUser(userId: string, duration: number, reason?: string): Promise<TwitchBanResponse> {
        if (!userId.trim()) {
            throw new Error("El identificador del usuario es obligatorio.");
        }

        if (!Number.isInteger(duration) || duration < 1 || duration > 1_209_600) {
            throw new Error("La duración del timeout debe estar entre 1 segundo y 14 días.");
        }

        return this.suspendUser(userId, {
            duration,
            reason
        });
    }

    async banUser(userId: string, reason?: string): Promise<TwitchBanResponse> {
        if (!userId.trim()) {
            throw new Error("El identificador del usuario es obligatorio.");
        }

        return this.suspendUser(userId, { reason });
    }

    private async suspendUser(
        userId: string,
        options: {
            duration?: number;
            reason?: string;
        }
    ): Promise<TwitchBanResponse> {
        const moderator = await this.getAuthenticatedUser();

        const params = new URLSearchParams({
            broadcaster_id: moderator.id,
            moderator_id: moderator.id
        });

        const response = await this.request<TwitchApiResponse<TwitchBanResponse>>(`/moderation/bans?${params.toString()}`, {
            method: "POST",
            body: JSON.stringify({
                data: {
                    user_id: userId,
                    ...(options.duration !== undefined ? { duration: options.duration } : {}),
                    ...(options.reason?.trim() ? { reason: options.reason.trim() } : {})
                }
            })
        });

        const result = response.data[0];

        if (!result) {
            throw new Error("Twitch no ha devuelto información sobre la suspensión.");
        }

        return result;
    }

    async warnUser(userId: string, reason: string): Promise<void> {
        if (!userId.trim()) {
            throw new Error("El identificador del usuario es obligatorio.");
        }

        if (!reason.trim()) {
            throw new Error("Debes indicar el motivo de la advertencia.");
        }

        const moderator = await this.getAuthenticatedUser();

        const params = new URLSearchParams({
            broadcaster_id: moderator.id,
            moderator_id: moderator.id
        });

        await this.request(`/moderation/warnings?${params.toString()}`, {
            method: "POST",
            body: JSON.stringify({
                data: {
                    user_id: userId,
                    reason: reason.trim()
                }
            })
        });
    }

    invalidateUser(): void {
        this.user = null;
    }

    async validateConnection(): Promise<TwitchUser> {
        this.user = null;

        const user = await this.getAuthenticatedUser();

        console.log(`[TwitchModeration] Cuenta validada: ${user.display_name} (${user.id})`);

        return user;
    }
}

export default new TwitchModerationService();
