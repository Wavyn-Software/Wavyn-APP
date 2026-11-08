// src/server/modules/twitch/services/TwitchModerationService.ts

import TwitchConfig from "@/config/twitch";
import OAuthTokenService from "@/server/modules/oauth/services/OAuthTokenService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";
import { WebSocket } from "ws";
import EventBus from "@/server/events/EventBus";
import { MessageType } from "@/shared/socket/MessageType";
import type { AutoModMessage } from "@/shared/models/AutoModMessage";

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

type TwitchPinnedMessageResponse = {
    message_id: string;
    sender_user_name: string;
    message?: { text?: string };
    ends_at: string | null;
};

type TwitchSendMessageResponse = {
    message_id: string;
    is_sent: boolean;
    drop_reason?: { code: string; message: string } | null;
};

export type TwitchPinnedMessage = {
    messageId: string;
    text: string;
    senderName: string;
    /** null = fijado hasta que acabe el directo. */
    endsAt: string | null;
};

/**
 * La cuenta de Twitch no está conectada, el token ha caducado o le falta un permiso:
 * hay que volver a conectarla. No es un fallo inesperado.
 */
export class TwitchAuthError extends Error {
    readonly status = 401;
}

const EXPIRED_MESSAGE = "El token de Twitch ha caducado o no es válido. Vuelve a conectar la cuenta.";

async function readErrorMessage(response: Response): Promise<string> {
    try {
        return ((await response.json()) as TwitchApiError).message ?? "";
    } catch {
        // La respuesta de error puede no contener JSON.
        return "";
    }
}

class TwitchModerationService {
    private user: TwitchUser | null = null;
    private eventSocket: WebSocket | null = null;
    private eventSubRetryTimer: ReturnType<typeof setTimeout> | null = null;
    private shuttingDown = false;
    private readonly reconnectingEventSockets = new WeakSet<WebSocket>();

    /** Token vigente (lo renueva `OAuthTokenRefreshModule` antes de que caduque). */
    private async getAccessToken(): Promise<string> {
        const token = await OAuthTokenService.getAccessToken(Platform.Twitch).catch(() => {
            throw new TwitchAuthError(EXPIRED_MESSAGE);
        });

        if (!token) {
            throw new TwitchAuthError("Twitch no está conectado. Inicia sesión con Twitch desde Wavyn.");
        }

        return token;
    }

    private async request<T>(endpoint: string, init: RequestInit = {}): Promise<T> {
        const clientId = this.getClientId();

        const send = (accessToken: string) =>
            fetch(`${TwitchConfig.api}${endpoint}`, {
                ...init,
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Client-Id": clientId,
                    ...(init.body ? { "Content-Type": "application/json" } : {}),
                    ...init.headers
                }
            });

        const accessToken = await this.getAccessToken();
        let response = await send(accessToken);
        let details = response.ok ? "" : await readErrorMessage(response);

        // Token revocado o caducado antes de tiempo (no por falta de un scope): se renueva y se reintenta una vez.
        if (response.status === 401 && !/scope/i.test(details)) {
            const refreshed = await OAuthTokenService.refresh(Platform.Twitch, accessToken).catch(() => null);

            if (refreshed) {
                response = await send(refreshed);
                details = response.ok ? "" : await readErrorMessage(response);
            }
        }

        if (!response.ok) {
            // Twitch también responde 401 cuando falta un scope (p. ej. "Missing scope: user:write:chat").
            if (response.status === 401 && /scope/i.test(details)) {
                throw new TwitchAuthError(
                    `La cuenta de Twitch conectada no tiene el permiso necesario (${details}). Vuelve a conectarla aceptando ese permiso.`
                );
            }

            if (response.status === 401) {
                this.user = null;

                throw new TwitchAuthError(EXPIRED_MESSAGE);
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
        this.shuttingDown = false;
        this.user = null;

        // No bloqueamos el arranque de Wavyn si Twitch no está conectado.
        try {
            if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Twitch)) {
                return;
            }

            const user = await this.getAuthenticatedUser();
            await this.connectAutoModEvents(user);

            console.log("[TwitchModeration] Cuenta de Twitch preparada.");
        } catch (error) {
            this.user = null;

            if (error instanceof TwitchAuthError) {
                console.warn(`[TwitchModeration] ${error.message}`);
            } else {
                console.error("[TwitchModeration] No se pudo preparar la cuenta:", error);
            }
        }
    }

    async shutdown(): Promise<void> {
        this.shuttingDown = true;
        this.user = null;
        if (this.eventSubRetryTimer) clearTimeout(this.eventSubRetryTimer);
        this.eventSubRetryTimer = null;
        this.eventSocket?.close();
        this.eventSocket = null;
    }

    private async connectAutoModEvents(user: TwitchUser): Promise<void> {
        if (this.shuttingDown || this.eventSocket) return;
        const socket = new WebSocket("wss://eventsub.wss.twitch.tv/ws");
        this.eventSocket = socket;

        socket.on("message", raw => {
            void this.handleAutoModEventSubMessage(socket, user, raw.toString());
        });
        socket.on("error", error => console.error("[TwitchAutoMod] EventSub WebSocket error:", error));
        socket.on("close", () => {
            if (this.eventSocket !== socket) return;
            this.eventSocket = null;
            if (!this.shuttingDown) {
                this.eventSubRetryTimer = setTimeout(() => {
                    this.eventSubRetryTimer = null;
                    void this.connectAutoModEvents(user);
                }, 5000);
            }
        });
    }

    private async handleAutoModEventSubMessage(socket: WebSocket, user: TwitchUser, raw: string): Promise<void> {
        let frame: any;
        try {
            frame = JSON.parse(raw);
        } catch {
            return;
        }
        const messageType = frame.metadata?.message_type;
        if (messageType === "session_reconnect" && frame.payload?.session?.reconnect_url) {
            if (this.eventSocket === socket) {
                this.eventSocket = new WebSocket(frame.payload.session.reconnect_url);
                socket.close();
                const replacement = this.eventSocket;
                this.reconnectingEventSockets.add(replacement);
                replacement.on("message", next => {
                    void this.handleAutoModEventSubMessage(replacement, user, next.toString());
                });
                replacement.on("error", error => console.error("[TwitchAutoMod] EventSub WebSocket error:", error));
                replacement.on("close", () => {
                    if (this.eventSocket !== replacement) return;
                    this.eventSocket = null;
                    if (!this.shuttingDown)
                        this.eventSubRetryTimer = setTimeout(() => {
                            this.eventSubRetryTimer = null;
                            void this.connectAutoModEvents(user);
                        }, 5000);
                });
            }
            return;
        }
        if (messageType === "session_welcome") {
            if (this.reconnectingEventSockets.has(socket)) return;
            const sessionId = frame.payload?.session?.id;
            if (!sessionId || this.eventSocket !== socket) return;
            try {
                await this.request("/eventsub/subscriptions", {
                    method: "POST",
                    body: JSON.stringify({
                        type: "automod.message.hold",
                        version: "1",
                        condition: { broadcaster_user_id: user.id, moderator_user_id: user.id },
                        transport: { method: "websocket", session_id: sessionId }
                    })
                });
                console.log("[TwitchAutoMod] Suscripción a mensajes retenidos activa.");
            } catch (error) {
                console.error(
                    "[TwitchAutoMod] No se pudo suscribir. Reconecta Twitch y acepta el scope moderator:manage:automod:",
                    error
                );
                socket.close();
            }
            return;
        }
        if (messageType !== "notification" || frame.payload?.subscription?.type !== "automod.message.hold") return;
        const event = frame.payload.event;
        if (!event?.message_id || !event.user_id) return;
        const held: AutoModMessage = {
            id: String(event.message_id),
            platform: "Twitch",
            user: {
                id: String(event.user_id),
                username: event.user_login ?? event.user_name ?? "unknown",
                displayName: event.user_name ?? event.user_login ?? "Unknown"
            },
            message: typeof event.message === "string" ? event.message : (event.message?.text ?? ""),
            heldAt: event.held_at ? new Date(event.held_at).getTime() : Date.now(),
            level: Number(event.level ?? 0),
            category: event.category
        };
        EventBus.publish({ type: MessageType.AutoModMessageHeld, data: held });
    }

    async resolveHeldAutoModMessage(messageId: string, action: "ALLOW" | "DENY"): Promise<void> {
        const moderator = await this.getAuthenticatedUser();
        await this.request("/moderation/automod/message", {
            method: "POST",
            body: JSON.stringify({ user_id: moderator.id, msg_id: messageId, action })
        });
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

    /**
     * Mensaje fijado actualmente en el chat del canal (o null si no hay ninguno).
     */
    async getPinnedMessage(): Promise<TwitchPinnedMessage | null> {
        const moderator = await this.getAuthenticatedUser();

        const params = new URLSearchParams({
            broadcaster_id: moderator.id,
            moderator_id: moderator.id
        });

        const response = await this.request<TwitchApiResponse<TwitchPinnedMessageResponse>>(`/chat/pins?${params.toString()}`);

        const pinned = response.data[0];

        if (!pinned) {
            return null;
        }

        return {
            messageId: pinned.message_id,
            text: pinned.message?.text ?? "",
            senderName: pinned.sender_user_name,
            endsAt: pinned.ends_at
        };
    }

    /**
     * Fija un mensaje del chat. Sin duración, queda fijado hasta que acabe el
     * directo; con duración, entre 30 segundos y 30 minutos. Solo puede haber
     * un mensaje fijado: el nuevo sustituye al anterior.
     */
    async pinMessage(messageId: string, durationSeconds?: number): Promise<void> {
        if (!messageId.trim()) {
            throw new Error("El identificador del mensaje es obligatorio.");
        }

        if (
            durationSeconds !== undefined &&
            (!Number.isInteger(durationSeconds) || durationSeconds < 30 || durationSeconds > 1800)
        ) {
            throw new Error("La duración debe estar entre 30 segundos y 30 minutos.");
        }

        const moderator = await this.getAuthenticatedUser();

        const params = new URLSearchParams({
            broadcaster_id: moderator.id,
            moderator_id: moderator.id,
            message_id: messageId,
            ...(durationSeconds !== undefined ? { duration_seconds: String(durationSeconds) } : {})
        });

        await this.request(`/chat/pins?${params.toString()}`, { method: "PUT" });
    }

    async unpinMessage(messageId: string): Promise<void> {
        if (!messageId.trim()) {
            throw new Error("El identificador del mensaje es obligatorio.");
        }

        const moderator = await this.getAuthenticatedUser();

        const params = new URLSearchParams({
            broadcaster_id: moderator.id,
            moderator_id: moderator.id,
            message_id: messageId
        });

        await this.request(`/chat/pins?${params.toString()}`, { method: "DELETE" });
    }

    /**
     * Envía un mensaje nuevo al chat con la cuenta conectada y lo fija.
     * Requiere el scope user:write:chat además de moderator:manage:chat_messages.
     */
    async sendPinnedMessage(text: string, durationSeconds?: number): Promise<void> {
        const messageId = await this.sendMessage(text);

        await this.pinMessage(messageId, durationSeconds);
    }

    /**
     * Envía un mensaje al chat con la cuenta conectada; con `replyToMessageId`,
     * como respuesta a ese mensaje. Requiere el scope user:write:chat.
     */
    async sendMessage(text: string, replyToMessageId?: string): Promise<string> {
        const message = text.trim();

        if (!message) {
            throw new Error("El mensaje no puede estar vacío.");
        }

        if (message.length > 500) {
            throw new Error("El mensaje no puede superar los 500 caracteres.");
        }

        const user = await this.getAuthenticatedUser();

        const response = await this.request<TwitchApiResponse<TwitchSendMessageResponse>>("/chat/messages", {
            method: "POST",
            body: JSON.stringify({
                broadcaster_id: user.id,
                sender_id: user.id,
                message,
                ...(replyToMessageId ? { reply_parent_message_id: replyToMessageId } : {})
            })
        });

        const sent = response.data[0];

        if (!sent?.is_sent || !sent.message_id) {
            throw new Error(
                `Twitch no ha enviado el mensaje.${sent?.drop_reason?.message ? ` ${sent.drop_reason.message}` : ""}`
            );
        }

        return sent.message_id;
    }

    invalidateUser(): void {
        this.user = null;
    }

    async validateConnection(): Promise<TwitchUser> {
        this.user = null;

        const user = await this.getAuthenticatedUser();

        this.eventSocket?.close();
        this.eventSocket = null;
        if (this.eventSubRetryTimer) clearTimeout(this.eventSubRetryTimer);
        this.eventSubRetryTimer = null;
        await this.connectAutoModEvents(user);

        console.log(`[TwitchModeration] Cuenta validada: ${user.display_name} (${user.id})`);

        return user;
    }
}

export default new TwitchModerationService();
