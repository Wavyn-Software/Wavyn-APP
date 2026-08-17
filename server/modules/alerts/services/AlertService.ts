// server/modules/alerts/services/AlertService.ts

import { randomUUID } from "node:crypto";

import manager from "@/server/infrastructure/websocket/manager";
import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import AlertStatus from "@/shared/models/AlertStatus";
import type { UserData } from "@/shared/models/UserData";
import type { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

class AlertService {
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

        AlertRepository.cancel(id);

        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        return true;
    }

    handleFollow(platform: Platform, user: UserData) {
        this.create(
            platform,

            StreamElementsEventType.Follow,

            "DashboardTest",

            {
                user
            }
        );
    }

    handleSubscribe(
        platform: Platform,

        user: UserData,

        options?: {
            months?: number;

            tier?: string;

            count?: number;
        }
    ) {
        this.create(
            platform,

            StreamElementsEventType.Subscribe,

            "DashboardTest",

            {
                user,

                months: options?.months ?? 1,

                tier: options?.tier ?? ""
            }
        );
    }

    handleRaid(
        platform: Platform,

        user: UserData,

        viewers: number
    ) {
        this.create(
            platform,

            StreamElementsEventType.Raid,

            "DashboardTest",

            {
                user,

                viewers
            }
        );
    }

    handleTip(
        platform: Platform,

        user: UserData,

        amount: number,

        currency = "€"
    ) {
        this.create(
            platform,

            StreamElementsEventType.Tip,

            "DashboardTest",

            {
                user,

                amount,

                currency
            }
        );
    }

    handleCheer(
        platform: Platform,

        user: UserData,

        bits: number
    ) {
        this.create(
            platform,

            StreamElementsEventType.Cheer,

            "DashboardTest",

            {
                user,

                bits
            }
        );
    }

    handleSubscribeGifted(
        platform: Platform,

        user: UserData,

        count: number
    ) {
        this.create(
            platform,

            StreamElementsEventType.SubscribeGifted,

            "DashboardTest",

            {
                user,

                count
            }
        );
    }

    handleSubscribePrime(
        platform: Platform,

        user: UserData,

        options?: {
            months?: number;

            tier?: string;
        }
    ) {
        this.create(
            platform,

            StreamElementsEventType.SubscribePrime,

            "DashboardTest",

            {
                user,

                months: options?.months ?? 1,

                tier: options?.tier ?? "1"
            }
        );
    }
}

export default new AlertService();
