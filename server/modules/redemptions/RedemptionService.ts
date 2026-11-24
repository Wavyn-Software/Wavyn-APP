// server/modules/redemptions/RedemptionService.ts

import EventBus from "@/server/events/EventBus";
import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";
import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";
import AlertService from "@/server/modules/alerts/services/AlertService";
import ChatCache from "@/server/modules/chat/ChatCache";

import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { ChatMessage } from "@/shared/models/ChatMessage";
import {
    type RedemptionAction,
    type RedemptionInfo,
    type RedemptionPayload,
    type RedemptionStatus,
    redemptionAlertId
} from "@/shared/models/Redemption";
import { PLATFORM_LABELS, Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

/** Error con un mensaje pensado para el usuario (se muestra tal cual en el toast). */
export class RedemptionError extends Error {}

/** Completa (true) o rechaza (false) el canje en la plataforma. */
type RedemptionResolver = (redemption: RedemptionInfo, complete: boolean) => Promise<void>;

export interface RedemptionEvent {
    redemption: RedemptionInfo;
    user: RedemptionPayload["user"];
    /** Lo que ha escrito el usuario al canjearla. */
    message: string;
    redeemedAt: number;
    /** Color del nombre en el chat. */
    color?: string;
}

const pointsLabel = (platform: Platform) => (platform === Platform.Kick ? "puntos" : "puntos del canal");

/**
 * Canjes de recompensas de Twitch (EventSub) y Kick (webhooks vía el backend). Se guardan en el feed de actividad
 * (tabla alerts, tipo "redemption", nunca en la cola del overlay) y se avisan en el Multi Chat, donde se pueden completar o
 * rechazar (devolviendo los puntos) si la recompensa la creó la app de Wavyn.
 */
class RedemptionService {
    private readonly resolvers = new Map<Platform, RedemptionResolver>();

    /** Cada plataforma registra cómo completar o rechazar sus canjes (así este servicio no depende de ellas). */
    registerResolver(platform: Platform, resolver: RedemptionResolver) {
        this.resolvers.set(platform, resolver);
    }

    private notifyFeed() {
        EventBus.publish({ type: MessageType.AlertsUpdated, data: {} });
    }

    /** Nuevo canje, o un cambio de estado de uno que ya estaba (Kick avisa con el mismo evento). */
    record(platform: Platform, event: RedemptionEvent) {
        const id = redemptionAlertId(platform, event.redemption.id);
        const existing = AlertRepository.get(id);

        if (existing) {
            this.updateStatus(platform, event.redemption.id, event.redemption.status);
            return;
        }

        const payload: RedemptionPayload = {
            user: event.user,
            message: event.message,
            redemption: event.redemption,
            reward: event.redemption.rewardTitle,
            rewardId: event.redemption.rewardId,
            cost: event.redemption.cost
        };

        // Feed de actividad y, si su alerta está activada (y la de esa recompensa), la cola del overlay.
        AlertService.createFeedEvent(platform, StreamElementsEventType.Redemption, id, "Redemption", payload, event.redeemedAt);

        const { redemption } = event;
        const text = event.message.trim();

        const chatMessage: ChatMessage = {
            id,
            platform,
            system: true,
            user: {
                id: event.user.id,
                username: event.user.username,
                displayName: event.user.displayName,
                color: event.color,
                profileImageUrl: event.user.avatar
            },
            timestamp: event.redeemedAt,
            event: {
                kind: "redemption",
                text: `${event.user.displayName} ha canjeado ${redemption.rewardTitle} (${redemption.cost.toLocaleString("es-ES")} ${pointsLabel(platform)})`,
                amount: redemption.cost,
                redemption
            },
            fragments: text ? [{ type: "text", text }] : []
        };

        ChatHandler.message(chatMessage);
    }

    updateStatus(platform: Platform, redemptionId: string, status: RedemptionStatus) {
        const id = redemptionAlertId(platform, redemptionId);
        const alert = AlertRepository.get(id);

        if (!alert) {
            return;
        }

        const payload = alert.payload as RedemptionPayload;

        if (payload.redemption.status === status) {
            return;
        }

        AlertRepository.updatePayload(id, { ...payload, redemption: { ...payload.redemption, status } });

        ChatCache.update(id, message =>
            message.event?.redemption ? { ...message, event: { ...message.event, redemption: { ...message.event.redemption, status } } } : message
        );

        EventBus.publish({ type: MessageType.RedemptionUpdated, data: { platform, id: redemptionId, status } });

        this.notifyFeed();
    }

    /** Completar o rechazar desde el feed o el Multi Chat. */
    async resolve(platform: Platform, redemptionId: string, action: RedemptionAction) {
        const alert = AlertRepository.get(redemptionAlertId(platform, redemptionId));

        if (alert?.type !== StreamElementsEventType.Redemption) {
            throw new RedemptionError("No se ha encontrado el canje.");
        }

        const { redemption } = alert.payload as RedemptionPayload;

        if (redemption.status !== "pending") {
            throw new RedemptionError(redemption.status === "fulfilled" ? "El canje ya está completado." : "El canje ya está rechazado.");
        }

        if (!redemption.manageable) {
            throw new RedemptionError(
                `Esta recompensa no la ha creado Wavyn: ${PLATFORM_LABELS[platform]} solo deja gestionar sus canjes desde su propio panel.`
            );
        }

        const resolver = this.resolvers.get(platform);

        if (!resolver) {
            throw new RedemptionError(`${PLATFORM_LABELS[platform]} no está conectado.`);
        }

        const complete = action === "complete";

        try {
            await resolver(redemption, complete);
        } catch (error) {
            // El detalle técnico, al log; al usuario, un mensaje sin datos de la API.
            console.error(`[Redemptions] No se pudo ${complete ? "completar" : "rechazar"} el canje ${redemptionId}:`, error);

            if (error instanceof RedemptionError) throw error;

            throw new RedemptionError(
                `No se ha podido ${complete ? "completar" : "rechazar"} el canje en ${PLATFORM_LABELS[platform]}. Inténtalo de nuevo en unos segundos.`
            );
        }

        this.updateStatus(platform, redemptionId, complete ? "fulfilled" : "canceled");
    }
}

export default new RedemptionService();
