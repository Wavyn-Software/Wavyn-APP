// server/modules/kick/services/KickEventsService.ts

import { WebSocket } from "ws";

import BackendConfig from "@/config/backend";
import type { Lifecycle } from "@/server/core/Lifecycle";
import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";
import RedemptionService, { RedemptionError } from "@/server/modules/redemptions/RedemptionService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import ApplicationEventBus from "@/server/events/ApplicationEventBus";
import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";
import AlertService from "@/server/modules/alerts/services/AlertService";

import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";

import type { ServiceHealth } from "@/shared/models/ApplicationStatus";

import type { ChatEvent, ChatMessage } from "@/shared/models/ChatMessage";
import type { RedemptionInfo, RedemptionStatus } from "@/shared/models/Redemption";
import { Platform } from "@/shared/platform/Platform";

import OAuthDisconnectService from "@/server/modules/oauth/services/OAuthDisconnectService";

import KickModerationService, {
    KICK_REQUIRED_SCOPES,
    KickPermissionError,
    missingScopesLog,
    missingScopesMessage
} from "./KickModerationService";

/** Eventos de Kick que se escuchan: llegan por webhook al backend, que los publica en Redis (wavyn-app:kick:<user_id>). */
const EVENTS = [
    "channel.reward.redemption.updated",
    "channel.subscription.new",
    "channel.subscription.renewal",
    "channel.subscription.gifts",
    "kicks.gifted"
];

/** Espera entre reintentos (el último se repite). */
const RETRY_DELAYS_MS = [5000, 10_000, 30_000, 60_000];
const HEARTBEAT_INTERVAL_MS = 30_000;
const CHECK_INTERVAL_MS = 5 * 60_000;
const CHECK_RETRY_MS = 60_000;
const MAX_SEEN = 500;

const REDEMPTION_STATUS: Record<string, RedemptionStatus> = {
    pending: "pending",
    accepted: "fulfilled",
    rejected: "canceled"
};

const FAILURE_REASONS: Record<string, string> = {
    NOT_PENDING: "El canje ya no está pendiente.",
    NOT_FOUND: "Kick no encuentra el canje.",
    NOT_OWNED: "Esta recompensa no la ha creado Wavyn: Kick solo deja gestionarla desde su panel."
};

interface KickUserData {
    user_id?: number;
    username?: string;
    profile_picture?: string;
    is_anonymous?: boolean;
    identity?: { username_color?: string };
}

interface KickEventPacket {
    type?: string;
    id?: string;
    data?: any;
}

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("es-ES")} ${count === 1 ? one : many}`;

const displayName = (user?: KickUserData | null) => (user?.is_anonymous || !user?.username ? "Un anónimo" : user.username);

class KickEventsService implements Lifecycle {
    private socket: WebSocket | null = null;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    private checkTimer: ReturnType<typeof setTimeout> | null = null;
    private retryTimer: ReturnType<typeof setTimeout> | null = null;
    private awaitingPong = false;
    private stopped = true;
    private userId: number | null = null;
    private readonly seen = new Set<string>();
    /** Recompensas que Wavyn puede gestionar (can_manage de Kick). */
    private readonly manageableRewards = new Map<string, boolean>();

    // ================================================================
    // Estado (dashboard). Los eventos dependen de tres cosas que pueden fallar por separado: las suscripciones de Kick
    // (Kick las borra si el webhook falla más de un día), el backend que recibe los webhooks y la conexión con Redis.
    // ================================================================

    private health: ServiceHealth = { state: "disabled", text: "Sin cuenta conectada" };
    private redisConnected = false;
    private redisAttempts = 0;
    private retryAttempts = 0;
    /** Último problema de la comprobación periódica (backend o suscripciones). */
    private checkProblem: { text: string; error: string } | null = null;

    private setHealth(health: Partial<ServiceHealth>) {
        this.health = { ...this.health, ...health };
        ApplicationEventBus.publishStatusChanged();
    }

    /** Recalcula el estado a partir de la conexión con Redis y la última comprobación. */
    private refreshHealth() {
        if (this.stopped) return;

        if (!this.redisConnected) {
            this.setHealth({
                state: "connecting",
                text: this.redisAttempts > 0 ? "Reconectando..." : "Conectando...",
                retryAt: null
            });
            return;
        }

        if (this.checkProblem) {
            this.setHealth({ state: "error", text: this.checkProblem.text, error: this.checkProblem.error, retryAt: null });
            return;
        }

        this.setHealth({ state: "online", text: "Recibiendo eventos", error: null, retryAt: null });
    }

    getEventsHealth(): ServiceHealth {
        if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Kick)) {
            return { state: "disabled", text: "Sin cuenta conectada" };
        }

        return { ...this.health };
    }

    async initialize(): Promise<void> {
        this.stopped = false;
        this.clearTimers();

        if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Kick)) {
            this.setHealth({ state: "disabled", text: "Sin cuenta conectada", error: null, retryAt: null });
            return;
        }

        this.setHealth({ state: "connecting", text: this.retryAttempts > 0 ? "Reconectando..." : "Conectando...", retryAt: null });

        try {
            const user = await KickModerationService.getUser();

            this.userId = user.user_id;
            this.retryAttempts = 0;

            // Cuenta conectada sin todos los permisos (no marcó todos los datos a compartir, o la app de Kick no los tiene
            // activados): se desconecta y se avisa con un toast para que se vuelva a conectar con todos.
            const granted = await KickModerationService.getGrantedScopes();
            const missing = KICK_REQUIRED_SCOPES.filter(scope => !granted.includes(scope));

            if (missing.length) {
                const message = missingScopesMessage(missing);

                console.warn(`[KickEvents] ${missingScopesLog(missing)}`);
                this.setHealth({ state: "error", text: "Faltan permisos de Kick", error: message, retryAt: null });

                await OAuthDisconnectService.disconnect(Platform.Kick, missingScopesLog(missing), message);
                return;
            }

            RedemptionService.registerResolver(Platform.Kick, (redemption, complete) => this.resolve(redemption, complete));

            this.connect();

            await this.check();

            console.log("[KickEvents] Eventos de Kick preparados.");
        } catch (error) {
            console.error("[KickEvents] No se pudieron preparar los eventos de Kick:", error);

            // Permisos que faltan: no se arregla reintentando.
            if (error instanceof KickPermissionError) {
                this.setHealth({ state: "error", text: "Faltan permisos de Kick", error: error.message, retryAt: null });
                return;
            }

            // Sin token ya no se reintenta: la cuenta se ha desconectado (permisos o token no renovable).
            if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Kick)) {
                this.setHealth({ state: "disabled", text: "Sin cuenta conectada", error: null, retryAt: null });
                return;
            }

            // API de Kick caída o bloqueada, sin conexión...: se vuelve a intentar.
            const delay = RETRY_DELAYS_MS[Math.min(this.retryAttempts, RETRY_DELAYS_MS.length - 1)];
            this.retryAttempts++;

            this.setHealth({
                state: "error",
                text: "No se puede conectar con Kick",
                error: "No se puede conectar con Kick. Se volverá a intentar automáticamente.",
                retryAt: Date.now() + delay
            });

            this.retryTimer = setTimeout(() => {
                this.retryTimer = null;
                void this.initialize();
            }, delay);
        }
    }

    private clearTimers() {
        for (const timer of [this.reconnectTimer, this.checkTimer, this.retryTimer]) if (timer) clearTimeout(timer);
        if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);

        this.reconnectTimer = null;
        this.checkTimer = null;
        this.retryTimer = null;
        this.heartbeatTimer = null;
    }

    shutdown(): void {
        this.stopped = true;
        this.clearTimers();

        const socket = this.socket;
        this.socket = null;
        this.redisConnected = false;
        socket?.close();
    }

    /**
     * Actualizar estado (dashboard), sin cortar la conexión si funciona: comprueba ya el backend y las suscripciones de
     * Kick (y las vuelve a crear si faltan). Si está parada, se vuelve a conectar.
     */
    async checkStatus(): Promise<void> {
        if (!StreamElementsService.getWidgetModerationAccessToken(Platform.Kick)) {
            this.setHealth({ state: "disabled", text: "Sin cuenta conectada", error: null, retryAt: null });
            return;
        }

        // Ya se está reintentando preparar la cuenta.
        if (this.retryTimer) return;

        if (this.stopped || this.userId === null) {
            await this.initialize();
            return;
        }

        if (!this.socket && !this.reconnectTimer) this.connect();

        await this.check();
    }

    /** Cuenta conectada o desconectada desde Wavyn, o el botón de reconectar del dashboard. */
    async restart(): Promise<void> {
        this.shutdown();
        KickModerationService.invalidateUser();
        this.manageableRewards.clear();
        this.retryAttempts = 0;
        this.redisAttempts = 0;
        this.checkProblem = null;
        await this.initialize();
    }

    /**
     * Comprobación periódica: que el backend responda y que la cuenta siga suscrita a todos los eventos (si faltan, se
     * vuelven a crear). Cada 5 minutos, o cada minuto mientras haya algún problema.
     */
    private async check() {
        if (this.checkTimer) clearTimeout(this.checkTimer);
        this.checkTimer = null;

        if (this.stopped) return;

        try {
            const backend = await fetch(`${BackendConfig.url}/health`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(
                () => null
            );

            if (!backend?.ok) {
                console.warn(`[KickEvents] El backend no responde${backend ? ` (HTTP ${backend.status})` : ""}.`);

                this.checkProblem = {
                    text: "Eventos de Kick no disponibles",
                    error: "El servicio que recibe los eventos de Kick no está disponible en este momento. Se volverá a intentar automáticamente."
                };
            } else {
                const missing = await this.subscribeEvents();

                if (missing.length) console.warn(`[KickEvents] Kick no ha aceptado: ${missing.join(", ")}.`);

                this.checkProblem = missing.length
                    ? { text: "Eventos de Kick no disponibles", error: "Kick no ha aceptado la suscripción a algunos eventos. Se volverá a intentar automáticamente." }
                    : null;
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);

            console.warn("[KickEvents] Error en la comprobación de Kick:", message);

            if (error instanceof KickPermissionError) {
                this.checkProblem = { text: "Faltan permisos de Kick", error: message };
            } else if (/webhook not enabled/i.test(message)) {
                // La app de Kick no tiene los webhooks activados: Kick no deja suscribirse a ningún evento.
                // No depende del usuario (es la configuración de la app de Wavyn en Kick): sin detalles técnicos.
                this.checkProblem = {
                    text: "Eventos de Kick no disponibles",
                    error: "Kick no está enviando los eventos de tu canal en este momento. No es un problema de tu cuenta. Se volverá a intentar automáticamente."
                };
            } else {
                this.checkProblem = { text: "No se puede conectar con Kick", error: "No se puede conectar con Kick. Se volverá a intentar automáticamente." };
            }
        }

        if (this.stopped) return;

        this.refreshHealth();

        this.checkTimer = setTimeout(() => void this.check(), this.checkProblem ? CHECK_RETRY_MS : CHECK_INTERVAL_MS);
        this.checkTimer.unref?.();
    }

    /** Suscribe la cuenta a los eventos que no tiene. Devuelve los que siguen sin estar suscritos. */
    private async subscribeEvents(): Promise<string[]> {
        const current = await KickModerationService.request<{ data?: { event?: string; name?: string }[] }>("/events/subscriptions");

        const existing = new Set((current?.data ?? []).map(subscription => subscription.event ?? subscription.name));
        const missing = EVENTS.filter(event => !existing.has(event));

        if (missing.length === 0) return [];

        console.log(`[KickEvents] Suscribiendo a: ${missing.join(", ")}`);

        const result = await KickModerationService.request<{ data?: { name?: string; error?: string }[] }>("/events/subscriptions", {
            method: "POST",
            body: JSON.stringify({ method: "webhook", events: missing.map(name => ({ name, version: 1 })) })
        });

        const failed: string[] = [];

        for (const item of result?.data ?? []) {
            if (item.error) {
                console.warn(`[KickEvents] No se pudo suscribir a ${item.name}: ${item.error}`);
                failed.push(`${item.name} (${item.error})`);
            }
        }

        return failed;
    }

    /** Canal de Redis donde el backend publica los webhooks de esta cuenta. Ping cada 30 s para detectar cortes. */
    private connect() {
        if (this.stopped || this.socket || this.userId === null) return;

        const socket = new WebSocket(BackendConfig.redisSubscribe(`wavyn-app:kick:${this.userId}`));
        this.socket = socket;
        this.awaitingPong = false;

        socket.on("open", () => {
            if (this.socket !== socket) return;

            this.redisConnected = true;
            this.redisAttempts = 0;
            this.refreshHealth();

            this.heartbeatTimer = setInterval(() => {
                if (this.socket !== socket) return;

                if (this.awaitingPong) {
                    console.warn("[KickEvents] Redis no responde al ping: se reconecta.");
                    socket.terminate();
                    return;
                }

                this.awaitingPong = true;
                socket.ping();
            }, HEARTBEAT_INTERVAL_MS);
            this.heartbeatTimer.unref?.();
        });

        socket.on("pong", () => {
            this.awaitingPong = false;
        });

        socket.on("message", raw => {
            if (this.socket !== socket) return;

            void this.handleMessage(raw.toString()).catch(error => console.error("[KickEvents] Error procesando un evento:", error));
        });

        socket.on("error", error => {
            console.error("[KickEvents] Error en la conexión con Redis:", error.message);
        });

        socket.on("close", () => {
            if (this.socket !== socket) return;

            this.socket = null;
            this.redisConnected = false;

            if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;

            if (this.stopped) return;

            const delay = RETRY_DELAYS_MS[Math.min(this.redisAttempts, RETRY_DELAYS_MS.length - 1)];
            this.redisAttempts++;

            this.setHealth({
                state: "connecting",
                text: "Reconectando...",
                error: "Se ha perdido la conexión con el servicio de eventos. Se volverá a intentar automáticamente.",
                retryAt: Date.now() + delay
            });

            this.reconnectTimer = setTimeout(() => {
                this.reconnectTimer = null;
                this.connect();
            }, delay);
        });
    }

    private async handleMessage(raw: string) {
        if (!raw.trim()) return;

        const payload = JSON.parse(raw) as { message?: unknown };
        const packet = (typeof payload.message === "string" ? JSON.parse(payload.message) : payload.message) as KickEventPacket | undefined;

        if (!packet?.type || !packet.data) return;

        this.health.lastMessageAt = Date.now();

        // Reintentos del webhook.
        if (packet.id) {
            if (this.seen.has(packet.id)) return;
            this.seen.add(packet.id);
            if (this.seen.size > MAX_SEEN) this.seen.delete(this.seen.values().next().value as string);
        }

        const data = packet.data;

        switch (packet.type) {
            case "channel.reward.redemption.updated":
                await this.redemption(data);
                return;

            case "channel.subscription.new": {
                const months = Number(data.duration ?? 1);

                this.notice(packet, data.subscriber, {
                    kind: "subscription",
                    text: `${displayName(data.subscriber)} se ha suscrito${months > 1 ? ` por ${plural(months, "mes", "meses")}` : ""}.`
                });
                return;
            }

            case "channel.subscription.renewal": {
                const months = Number(data.duration ?? 1);

                this.notice(packet, data.subscriber, {
                    kind: "resubscription",
                    text: `${displayName(data.subscriber)} ha renovado su suscripción.${months > 1 ? ` ¡Lleva ${plural(months, "mes", "meses")}!` : ""}`,
                    amount: months
                });
                return;
            }

            case "channel.subscription.gifts": {
                const giftees: KickUserData[] = data.giftees ?? [];
                const count = giftees.length || 1;
                const recipients = giftees.length === 1 ? ` a ${giftees[0].username}` : "";

                this.notice(packet, data.gifter, {
                    kind: count > 1 ? "community-gift" : "gift",
                    text: `${displayName(data.gifter)} ha regalado ${plural(count, "suscripción", "suscripciones")}${recipients}.`,
                    amount: count
                });
                return;
            }

            case "kicks.gifted": {
                const amount = Number(data.gift?.amount ?? 0);

                this.recordKicksInFeed(packet, amount);

                this.notice(
                    packet,
                    data.sender,
                    {
                        kind: "kicks",
                        text: `${displayName(data.sender)} ha enviado ${plural(amount, "KICK", "KICKs")}${data.gift?.name ? ` (${data.gift.name})` : ""}`,
                        amount
                    },
                    String(data.gift?.message ?? "")
                );
                return;
            }
        }
    }

    /** KICKs: feed de actividad y, si su alerta está activada, la cola del overlay. */
    private recordKicksInFeed(packet: KickEventPacket, amount: number) {
        const data = packet.data;
        const sender: KickUserData | undefined = data.sender;
        const createdAt = data.created_at ? new Date(data.created_at).getTime() : Date.now();
        // Por contenido, como los avisos del chat: un webhook repetido no lo duplica.
        const id = `kicks:kick:${sender?.user_id ?? "anonymous"}:${data.created_at ?? packet.id}`;

        if (AlertRepository.get(id)) return;

        AlertService.createFeedEvent(
            Platform.Kick,
            StreamElementsEventType.Kicks,
            id,
            "KickWebhook",
            {
                user: {
                    username: sender?.username ?? "",
                    displayName: displayName(sender),
                    avatar: sender?.profile_picture ?? ""
                },
                kicks: amount,
                gift: String(data.gift?.name ?? ""),
                message: String(data.gift?.message ?? "")
            },
            createdAt
        );
    }

    private notice(packet: KickEventPacket, user: KickUserData | null | undefined, event: ChatEvent, text = "") {
        const message: ChatMessage = {
            // Por contenido y no por el id del webhook: si la cuenta tuviera la suscripción repetida, el aviso no se duplica.
            id: `notification:kick:${packet.type}:${user?.user_id ?? "anonymous"}:${packet.data?.created_at ?? packet.id ?? crypto.randomUUID()}`,
            platform: Platform.Kick,
            system: true,
            user: {
                id: String(user?.user_id ?? ""),
                username: user?.username ?? "",
                displayName: displayName(user),
                color: user?.identity?.username_color,
                profileImageUrl: user?.profile_picture || undefined
            },
            timestamp: packet.data?.created_at ? new Date(packet.data.created_at).getTime() : Date.now(),
            event,
            fragments: text.trim() ? [{ type: "text", text }] : []
        };

        ChatHandler.message(message);
    }

    private async redemption(data: any) {
        const id = String(data.id ?? "");
        const rewardId = String(data.reward?.id ?? "");
        const status = REDEMPTION_STATUS[data.status] ?? "pending";

        if (!id) return;

        RedemptionService.record(Platform.Kick, {
            redemption: {
                id,
                rewardId,
                rewardTitle: String(data.reward?.title ?? "Recompensa"),
                cost: Number(data.reward?.cost ?? 0),
                status,
                manageable: status === "pending" && (await this.isManageable(id, rewardId))
            },
            user: {
                id: String(data.redeemer?.user_id ?? ""),
                username: String(data.redeemer?.username ?? ""),
                displayName: String(data.redeemer?.username ?? "Alguien"),
                avatar: data.redeemer?.profile_picture || undefined
            },
            message: String(data.user_input ?? ""),
            redeemedAt: data.redeemed_at ? new Date(data.redeemed_at).getTime() : Date.now()
        });
    }

    /** Kick solo deja aceptar o rechazar los canjes de las recompensas que creó la app (reward.can_manage). */
    private async isManageable(redemptionId: string, rewardId: string): Promise<boolean> {
        const cached = this.manageableRewards.get(rewardId);
        if (cached !== undefined) return cached;

        try {
            const params = new URLSearchParams({ id: redemptionId });
            const result = await KickModerationService.request<{ data?: { reward?: { id?: string; can_manage?: boolean } }[] }>(
                `/channels/rewards/redemptions?${params.toString()}`
            );

            const manageable = result?.data?.some(group => group.reward?.can_manage === true) ?? false;
            this.manageableRewards.set(rewardId, manageable);

            return manageable;
        } catch (error) {
            console.warn("[KickEvents] No se pudo comprobar si la recompensa se puede gestionar (¿falta channel:rewards:read?):", error);
            return false;
        }
    }

    /** Aceptar o rechazar (devuelve los puntos). Requiere channel:rewards:write. */
    private async resolve(redemption: RedemptionInfo, complete: boolean) {
        const result = await KickModerationService.request<{ data?: { id?: string; reason?: string }[] }>(
            `/channels/rewards/redemptions/${complete ? "accept" : "reject"}`,
            { method: "POST", body: JSON.stringify({ ids: [redemption.id] }) }
        );

        // Kick responde 200 con la lista de los que han fallado.
        const failure = result?.data?.find(item => item.id === redemption.id);

        if (failure) {
            throw new RedemptionError(FAILURE_REASONS[failure.reason ?? ""] ?? `Kick no ha podido ${complete ? "aceptar" : "rechazar"} el canje.`);
        }
    }
}

export default new KickEventsService();
