// server/modules/alerts/services/AlertService.ts

import { randomUUID } from "node:crypto";

import manager from "@/server/infrastructure/websocket/manager";
import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import AlertStatus from "@/shared/models/AlertStatus";
import type { UserData } from "@/shared/models/UserData";
import type { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

import { ALERT_THRESHOLD_MINIMUMS } from "@/shared/alerts/AlertThresholds";

interface FollowPayload {
    platform: Platform;
    user: UserData;
}

interface SubscribePayload {
    platform: Platform;
    user: UserData;
    months?: number;
    tier?: string;
    message?: string;
}

interface RaidPayload {
    platform: Platform;
    user: UserData;
    viewers: number;
}

interface CheerPayload {
    platform: Platform;
    user: UserData;
    bits: number;
    message?: string;
}

interface TipPayload {
    platform: Platform;
    user: UserData;
    amount: number;
    currency?: string;
    message?: string;
}

interface SubscribeGiftedPayload {
    platform: Platform;
    user: UserData;
    count: number;
}

interface SubscribePrimePayload {
    platform: Platform;
    user: UserData;
    months?: number;
    tier?: string;
    message?: string;
}

class AlertService {
    private shouldCreateAlert(type: StreamElementsEventType, value?: number): boolean {
        if (value === undefined) {
            return true;
        }

        const minimum = ALERT_THRESHOLD_MINIMUMS[type] ?? 0;

        return value >= minimum;
    }

    create(platform: Platform, type: StreamElementsEventType, provider: string, payload: unknown, priority = 0) {
        const id = randomUUID();

        AlertRepository.create({
            id,

            platform,

            type,

            provider,

            payload,

            status: AlertStatus.Pending,

            priority,

            created_at: Date.now(),

            started_at: null,

            finished_at: null
        });

        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        return id;
    }

    replay(id: string) {
        const alert = AlertRepository.get(id);

        if (!alert) {
            return null;
        }

        return this.create(
            alert.platform,

            alert.type,

            alert.provider,

            alert.payload,

            alert.priority
        );
    }

    cancel(id: string) {
        const alert = AlertRepository.get(id);

        if (alert?.status !== AlertStatus.Pending) {
            return false;
        }

        const isTestAlert = alert.provider === "DashboardTest" || alert.provider === "StreamElementsTest";
        const resolved = isTestAlert ? AlertRepository.removePending(id) : AlertRepository.completePending(id);

        if (!resolved) {
            return false;
        }

        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        return true;
    }

    handleFollow(payload: FollowPayload) {
        this.create(
            payload.platform,

            StreamElementsEventType.Follow,

            "DashboardTest",

            {
                user: payload.user
            }
        );
    }

    handleSubscribe(payload: SubscribePayload) {
        this.create(
            payload.platform,

            StreamElementsEventType.Subscribe,

            "DashboardTest",

            {
                user: payload.user,

                months: payload.months ?? 1,

                tier: payload.tier ?? "",

                message: payload.message ?? ""
            }
        );
    }

    handleRaid(payload: RaidPayload) {
        if (!this.shouldCreateAlert(StreamElementsEventType.Raid, payload.viewers)) {
            return;
        }

        this.create(
            payload.platform,

            StreamElementsEventType.Raid,

            "DashboardTest",

            {
                user: payload.user,

                viewers: payload.viewers
            }
        );
    }

    handleTip(payload: TipPayload) {
        if (!this.shouldCreateAlert(StreamElementsEventType.Tip, payload.amount)) {
            return;
        }

        this.create(
            payload.platform,

            StreamElementsEventType.Tip,

            "DashboardTest",

            {
                user: payload.user,

                amount: payload.amount,

                currency: payload.currency,

                message: payload.message ?? ""
            }
        );
    }

    handleCheer(payload: CheerPayload) {
        if (!this.shouldCreateAlert(StreamElementsEventType.Cheer, payload.bits)) {
            return;
        }

        this.create(
            payload.platform,
            StreamElementsEventType.Cheer,

            "DashboardTest",

            {
                user: payload.user,

                bits: payload.bits,

                message: payload.message ?? ""
            }
        );
    }

    handleSubscribeGifted(payload: SubscribeGiftedPayload) {
        if (!this.shouldCreateAlert(StreamElementsEventType.SubscribeGifted, payload.count)) {
            return;
        }

        this.create(
            payload.platform,

            StreamElementsEventType.SubscribeGifted,

            "DashboardTest",

            {
                user: payload.user,

                count: payload.count
            }
        );
    }

    handleSubscribePrime(payload: SubscribePrimePayload) {
        this.create(
            payload.platform,

            StreamElementsEventType.SubscribePrime,

            "DashboardTest",

            {
                user: payload.user,

                months: payload.months ?? 1,

                tier: payload.tier ?? "1",

                message: payload.message ?? ""
            }
        );
    }
}

export default new AlertService();
