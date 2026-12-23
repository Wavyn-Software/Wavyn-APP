// shared/models/Redemption.ts

import type { Platform } from "@wavyn/core/shared/Platform";

/**
 * Estado de un canje de recompensa (puntos del canal de Twitch, recompensas de Kick).
 * Twitch: UNFULFILLED / FULFILLED / CANCELED. Kick: pending / accepted / rejected.
 */
export type RedemptionStatus = "pending" | "fulfilled" | "canceled";

export interface RedemptionInfo {
    /** Id del canje en la plataforma. */
    id: string;

    rewardId: string;

    rewardTitle: string;

    /** Puntos que ha costado. */
    cost: number;

    status: RedemptionStatus;

    /**
     * Wavyn puede completarlo o rechazarlo. Twitch y Kick solo lo permiten con las recompensas creadas por la app de
     * Wavyn; el resto solo se gestionan desde la plataforma.
     */
    manageable: boolean;
}

/** Payload de un canje en el feed de actividad (tabla alerts, tipo "redemption"). */
export interface RedemptionPayload {
    user: {
        id: string;
        username: string;
        displayName: string;
        avatar?: string;
    };

    /** Texto que ha escrito el usuario al canjearla. */
    message: string;

    redemption: RedemptionInfo;

    /** Para la alerta: variables ({reward}, {cost}) y variantes (por coste y por recompensa). */
    reward: string;

    rewardId: string;

    cost: number;
}

export type RedemptionAction = "complete" | "reject";

/** MessageType.RedemptionUpdated. */
export interface RedemptionUpdate {
    platform: Platform;

    id: string;

    status: RedemptionStatus;
}

/** Id del canje en el feed (alerts) y en el chat: el mismo canje no se duplica. */
export const redemptionAlertId = (platform: Platform, id: string) => `redemption:${platform}:${id}`;
