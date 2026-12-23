// shared/models/Redemption.ts

import type { Platform } from "@wavyn/core/shared/Platform";

import type { RedemptionInfo, RedemptionStatus } from "@wavyn/core/shared/Redemption";

export type { RedemptionInfo, RedemptionStatus };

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
