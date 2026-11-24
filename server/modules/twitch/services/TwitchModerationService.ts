// src/server/modules/twitch/services/TwitchModerationService.ts

import TwitchConfig from "@/config/twitch";
import OAuthDisconnectService from "@/server/modules/oauth/services/OAuthDisconnectService";
import OAuthTokenService from "@/server/modules/oauth/services/OAuthTokenService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import { Platform } from "@/shared/platform/Platform";
import { WebSocket } from "ws";
import EventBus from "@/server/events/EventBus";
import { MessageType } from "@/shared/socket/MessageType";
import type { AutoModMessage } from "@/shared/models/AutoModMessage";
import RedemptionService from "@/server/modules/redemptions/RedemptionService";
import TwitchEventProcessor from "./TwitchEventProcessor";
import ApplicationEventBus from "@/server/events/ApplicationEventBus";
import type { ServiceHealth } from "@/shared/models/ApplicationStatus";

/** Espera entre reintentos de EventSub o de la API de Twitch (el último se repite). */
const EVENTSUB_RETRY_DELAYS_MS = [5000, 10_000, 30_000, 60_000];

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

/**
 * Twitch solo tiene puntos del canal (recompensas y canjes) en los canales afiliados o partner: al resto les responde
 * 403 "The broadcaster must have partner or affiliate status". No es un error de la cuenta ni de permisos.
 */
export function isNotAffiliateError(error: unknown): boolean {
    return /partner or affiliate/i.test(error instanceof Error ? error.message : String(error));
}

export const NOT_AFFILIATE_MESSAGE =
    "Este canal no tiene recompensas de puntos: Twitch solo las activa en los canales afiliados o partner.";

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
            // Sin el permiso (cuenta conectada antes de añadir un scope) o con el token caducado: se desconecta Twitch para
            // que se vuelva a conectar aceptando los permisos, en lugar de seguir fallando.
            if (response.status === 401 && /scope/i.test(details)) {
                const message = `La cuenta de Twitch conectada no tiene el permiso necesario (${details}). Vuelve a conectarla aceptando ese permiso.`;

                this.user = null;
                await OAuthDisconnectService.disconnect(Platform.Twitch, message);

                throw new TwitchAuthError(message);
            }

            if (response.status === 401) {
                this.user = null;
                await OAuthDisconnectService.disconnect(Platform.Twitch, EXPIRED_MESSAGE);

                throw new TwitchAuthError(EXPIRED_MESSAGE);
            }

            // EventSub responde 403 "subscription missing proper authorization" cuando al token le falta el scope.
            // Otros 403 (p. ej. banear a un moderador) no son un problema de la cuenta.
            if (response.status === 403 && /missing proper authorization|scope/i.test(details)) {
                const message = `A la cuenta de Twitch conectada le faltan permisos (${details}).`;

                this.user = null;
                await OAuthDisconnectService.disconnect(Platform.Twitch, message);

                throw new TwitchAuthError(message);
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

    // ================================================================
    // Estado de EventSub (dashboard): se reconecta solo si se cae o Twitch deja de enviar keepalives.
    // ================================================================

    private health: ServiceHealth = { state: "disabled", text: "Sin cuenta conectada" };
    private retryAttempts = 0;
    private keepaliveTimer: ReturnType<typeof setTimeout> | null = null;
    /** Sesión de EventSub actual (cambia con session_reconnect). */
    private sessionId: string | null = null;
    /** keepalive_timeout_seconds de la sesión más un margen: sin ningún mensaje en ese tiempo, la sesión está muerta. */
    private keepaliveTimeoutMs = 30_000;

    private setHealth(health: Partial<ServiceHealth>) {
        this.health = { ...this.health, ...health };
        ApplicationEventBus.publishStatusChanged();
    }

    getEventsHealth(): ServiceHealth {
        if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Twitch)) {
            return { state: "disabled", text: "Sin cuenta conectada" };
        }

        return { ...this.health };
    }

    private clearTimers() {
        if (this.eventSubRetryTimer) clearTimeout(this.eventSubRetryTimer);
        if (this.keepaliveTimer) clearTimeout(this.keepaliveTimer);

        this.eventSubRetryTimer = null;
        this.keepaliveTimer = null;
    }

    /** Vuelve a preparar la cuenta y EventSub más tarde, con esperas crecientes. */
    private scheduleRetry(reason: string) {
        if (this.shuttingDown) return;

        if (this.eventSubRetryTimer) clearTimeout(this.eventSubRetryTimer);

        const delay = EVENTSUB_RETRY_DELAYS_MS[Math.min(this.retryAttempts, EVENTSUB_RETRY_DELAYS_MS.length - 1)];
        this.retryAttempts++;

        this.setHealth({ state: "connecting", text: "Reconectando...", error: reason, retryAt: Date.now() + delay });

        this.eventSubRetryTimer = setTimeout(() => {
            this.eventSubRetryTimer = null;
            void this.initialize();
        }, delay);
    }

    async initialize(): Promise<void> {
        this.shuttingDown = false;
        this.user = null;
        this.clearTimers();

        // No bloqueamos el arranque de Wavyn si Twitch no está conectado.
        if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Twitch)) {
            this.setHealth({ state: "disabled", text: "Sin cuenta conectada", error: null, retryAt: null });
            return;
        }

        this.setHealth({ state: "connecting", text: this.retryAttempts > 0 ? "Reconectando..." : "Conectando...", retryAt: null });

        try {
            const user = await this.getAuthenticatedUser();

            RedemptionService.registerResolver(Platform.Twitch, (redemption, complete) =>
                this.updateRedemptionStatus(redemption.rewardId, redemption.id, complete ? "FULFILLED" : "CANCELED")
            );

            this.connectEventSub(user);

            console.log("[TwitchModeration] Cuenta de Twitch preparada.");
        } catch (error) {
            this.user = null;

            if (error instanceof TwitchAuthError) {
                // La cuenta se desconecta (OAuthDisconnectService): hay que volver a conectarla.
                console.warn(`[TwitchModeration] ${error.message}`);
                this.setHealth({ state: "error", text: "Vuelve a conectar Twitch", error: "Vuelve a conectar la cuenta de Twitch.", retryAt: null });
            } else {
                // API de Twitch caída, sin conexión, bloqueos de la red...: se vuelve a intentar.
                console.error("[TwitchModeration] No se pudo preparar la cuenta:", error);
                this.scheduleRetry("No se puede conectar con Twitch. Se volverá a intentar automáticamente.");
            }
        }
    }

    /**
     * Actualizar estado (dashboard), sin cortar la conexión si funciona: valida el token (si ya no vale, se desconecta la
     * cuenta) y que la sesión de EventSub siga teniendo suscripciones activas. Si está parada, se vuelve a conectar.
     */
    async checkStatus(): Promise<void> {
        if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Twitch)) {
            this.setHealth({ state: "disabled", text: "Sin cuenta conectada", error: null, retryAt: null });
            return;
        }

        // Ya se está reconectando: el reintento pendiente se encarga.
        if (this.eventSubRetryTimer) return;

        if (!this.eventSocket) {
            await this.initialize();
            return;
        }

        try {
            this.user = null;
            await this.getAuthenticatedUser();

            const socket = this.eventSocket;
            const sessionId = this.sessionId;

            if (!socket || !sessionId) return;

            const params = new URLSearchParams({ status: "enabled" });
            const response = await this.request<{ data: { transport?: { session_id?: string } }[] }>(
                `/eventsub/subscriptions?${params.toString()}`
            );

            const active = response.data.filter(subscription => subscription.transport?.session_id === sessionId).length;

            if (active === 0 && this.eventSocket === socket) {
                // Twitch ha dejado la sesión sin suscripciones: no llegaría ningún evento.
                this.health = { ...this.health, state: "connecting", error: "Twitch ha dejado de enviar eventos. Se volverá a intentar automáticamente." };
                socket.terminate();
                return;
            }

            this.setHealth({});
        } catch (error) {
            if (error instanceof TwitchAuthError) {
                this.setHealth({ state: "error", text: "Vuelve a conectar Twitch", error: "Vuelve a conectar la cuenta de Twitch.", retryAt: null });
                return;
            }

            this.setHealth({
                state: "error",
                text: "No se puede conectar con Twitch",
                error: "No se puede conectar con Twitch. Inténtalo de nuevo en unos minutos."
            });
        }
    }

    /** Cuenta conectada o desconectada desde Wavyn, o el botón de reconectar del dashboard. */
    async restart(): Promise<void> {
        await this.shutdown();
        this.manageableRewards = null;
        this.retryAttempts = 0;
        await this.initialize();
    }

    async shutdown(): Promise<void> {
        this.shuttingDown = true;
        this.user = null;
        this.clearTimers();
        const socket = this.eventSocket;
        this.eventSocket = null;
        socket?.close();
    }

    private connectEventSub(user: TwitchUser) {
        if (this.shuttingDown || this.eventSocket) return;

        this.keepaliveTimeoutMs = 30_000;
        this.attachEventSocket(new WebSocket("wss://eventsub.wss.twitch.tv/ws"), user);
    }

    private attachEventSocket(socket: WebSocket, user: TwitchUser) {
        this.eventSocket = socket;
        this.resetKeepalive(socket);

        socket.on("message", raw => {
            if (this.eventSocket !== socket) return;

            this.health.lastMessageAt = Date.now();
            this.resetKeepalive(socket);

            void this.handleAutoModEventSubMessage(socket, user, raw.toString());
        });

        socket.on("error", error => {
            console.error("[TwitchEventSub] EventSub WebSocket error:", error.message);
            // Detalle técnico solo en el log: el cierre de la conexión ya avisa en el dashboard.
        });

        socket.on("close", (code, reason) => {
            if (this.eventSocket !== socket) return;

            this.eventSocket = null;
            if (this.keepaliveTimer) clearTimeout(this.keepaliveTimer);
            this.keepaliveTimer = null;

            const text = reason.toString();
            console.warn(`[TwitchEventSub] Conexión cerrada (${code}) ${text}`);

            this.scheduleRetry(
                this.health.state === "online" || !this.health.error ? "Se ha perdido la conexión con Twitch. Se volverá a intentar automáticamente." : this.health.error
            );
        });
    }

    /** Twitch envía un keepalive cada pocos segundos: si deja de llegar nada, la sesión está muerta aunque no se cierre. */
    private resetKeepalive(socket: WebSocket) {
        if (this.keepaliveTimer) clearTimeout(this.keepaliveTimer);

        this.keepaliveTimer = setTimeout(() => {
            if (this.eventSocket !== socket) return;

            console.warn("[TwitchEventSub] Twitch ha dejado de enviar keepalives: se reconecta.");
            this.health = { ...this.health, state: "connecting", error: "Twitch ha dejado de enviar eventos. Se volverá a intentar automáticamente." };
            socket.terminate();
        }, this.keepaliveTimeoutMs);

        this.keepaliveTimer.unref?.();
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
            // Twitch pide pasar a otra conexión: la nueva hereda las suscripciones.
            if (this.eventSocket === socket) {
                const replacement = new WebSocket(frame.payload.session.reconnect_url);
                this.reconnectingEventSockets.add(replacement);
                this.attachEventSocket(replacement, user);
                socket.close();
            }
            return;
        }
        if (messageType === "session_welcome") {
            const keepalive = Number(frame.payload?.session?.keepalive_timeout_seconds);
            if (keepalive > 0) this.keepaliveTimeoutMs = (keepalive + 10) * 1000;
            this.resetKeepalive(socket);
            if (this.eventSocket === socket) this.sessionId = frame.payload?.session?.id ?? null;

            if (this.reconnectingEventSockets.has(socket)) return;
            const sessionId = frame.payload?.session?.id;
            if (!sessionId || this.eventSocket !== socket) return;
            // Cada suscripción por separado: si falta el permiso de una (cuenta conectada antes de añadirlo), el resto
            // siguen funcionando.
            const subscriptions = [
                {
                    type: "automod.message.hold",
                    condition: { broadcaster_user_id: user.id, moderator_user_id: user.id },
                    label: "mensajes retenidos por AutoMod",
                    scope: "moderator:manage:automod"
                },
                {
                    type: "channel.channel_points_custom_reward_redemption.add",
                    condition: { broadcaster_user_id: user.id },
                    label: "canjes de recompensas",
                    scope: "channel:manage:redemptions"
                },
                {
                    type: "channel.channel_points_custom_reward_redemption.update",
                    condition: { broadcaster_user_id: user.id },
                    label: "cambios de estado de los canjes",
                    scope: "channel:manage:redemptions"
                },
                {
                    type: "channel.chat.notification",
                    condition: { broadcaster_user_id: user.id, user_id: user.id },
                    label: "avisos del chat",
                    scope: "user:read:chat"
                }
            ];

            let failed = 0;
            let notApplicable = 0;

            await Promise.all(
                subscriptions.map(async ({ type, condition, label, scope }) => {
                    try {
                        await this.request("/eventsub/subscriptions", {
                            method: "POST",
                            body: JSON.stringify({
                                type,
                                version: "1",
                                condition,
                                transport: { method: "websocket", session_id: sessionId }
                            })
                        });
                        console.log(`[TwitchEventSub] Suscripción a ${label} activa.`);
                    } catch (error) {
                        // Canal sin puntos (ni afiliado ni partner): no hay canjes que escuchar.
                        if (isNotAffiliateError(error)) {
                            notApplicable++;
                            console.info(`[TwitchEventSub] Sin ${label}: el canal no es afiliado ni partner.`);
                            return;
                        }

                        failed++;
                        console.error(`[TwitchEventSub] No se pudo suscribir a ${label}. Reconecta Twitch y acepta el scope ${scope}:`, error);
                    }
                })
            );

            if (this.eventSocket !== socket) return;

            if (failed > 0 && failed + notApplicable === subscriptions.length) {
                // Sin ninguna suscripción Twitch cierra la sesión: se vuelve a intentar.
                this.health = { ...this.health, error: "Twitch no ha aceptado la suscripción a los eventos. Se volverá a intentar automáticamente." };
                socket.terminate();
                return;
            }

            this.retryAttempts = 0;
            this.setHealth({
                state: failed > 0 ? "error" : "online",
                text: failed > 0 ? `Faltan ${failed} de ${subscriptions.length - notApplicable} suscripciones` : "Recibiendo eventos",
                error: failed > 0 ? "Vuelve a conectar la cuenta de Twitch y acepta todos los permisos." : null,
                retryAt: null
            });
            return;
        }
        if (messageType !== "notification") return;
        const subscriptionType = frame.payload?.subscription?.type;
        if (subscriptionType !== "automod.message.hold") {
            void TwitchEventProcessor.process(subscriptionType, frame.payload?.event, user.id).catch(error =>
                console.error(`[TwitchEventSub] Error procesando ${subscriptionType}:`, error)
            );
            return;
        }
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

    private manageableRewards: { ids: Set<string>; fetchedAt: number } | null = null;

    /**
     * Si Wavyn puede completar o rechazar los canjes de esa recompensa: Twitch solo lo deja con las recompensas creadas
     * por el mismo Client ID. Se vuelve a pedir si la recompensa no está en la lista (puede ser nueva).
     */
    async isManageableReward(rewardId: string): Promise<boolean> {
        const stale = !this.manageableRewards || Date.now() - this.manageableRewards.fetchedAt > 60_000;

        if (stale || !this.manageableRewards?.ids.has(rewardId)) {
            try {
                const user = await this.getAuthenticatedUser();
                const params = new URLSearchParams({ broadcaster_id: user.id, only_manageable_rewards: "true" });
                const response = await this.request<TwitchApiResponse<{ id: string }>>(`/channel_points/custom_rewards?${params.toString()}`);

                this.manageableRewards = { ids: new Set(response.data.map(reward => reward.id)), fetchedAt: Date.now() };
            } catch (error) {
                // Sin channel:manage:redemptions (o canal sin puntos): no se puede gestionar ninguna.
                if (!isNotAffiliateError(error)) {
                    console.warn("[TwitchRedemptions] No se pudieron obtener las recompensas gestionables:", error);
                }
                this.manageableRewards = { ids: new Set(), fetchedAt: Date.now() };
            }
        }

        return this.manageableRewards?.ids.has(rewardId) ?? false;
    }

    /** Recompensas del canal (todas, también las creadas desde Twitch) para las variantes de la alerta de puntos. */
    async listRewards(): Promise<{ id: string; title: string; cost: number }[]> {
        const user = await this.getAuthenticatedUser();
        const params = new URLSearchParams({ broadcaster_id: user.id });
        const response = await this.request<TwitchApiResponse<{ id: string; title: string; cost: number }>>(
            `/channel_points/custom_rewards?${params.toString()}`
        );

        return response.data.map(({ id, title, cost }) => ({ id, title, cost }));
    }

    /** CANCELED devuelve los puntos al usuario. Requiere channel:manage:redemptions. */
    async updateRedemptionStatus(rewardId: string, redemptionId: string, status: "FULFILLED" | "CANCELED"): Promise<void> {
        const user = await this.getAuthenticatedUser();
        const params = new URLSearchParams({ broadcaster_id: user.id, reward_id: rewardId, id: redemptionId });

        await this.request(`/channel_points/custom_rewards/redemptions?${params.toString()}`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });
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

        const socket = this.eventSocket;
        this.eventSocket = null;
        socket?.close();
        this.clearTimers();
        this.shuttingDown = false;
        this.connectEventSub(user);

        console.log(`[TwitchModeration] Cuenta validada: ${user.display_name} (${user.id})`);

        return user;
    }
}

export default new TwitchModerationService();
