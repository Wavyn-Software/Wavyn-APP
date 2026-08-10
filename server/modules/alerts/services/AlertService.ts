// server/modules/alerts/services/AlertService.ts

import { randomUUID } from "node:crypto";

import manager from "@/server/infrastructure/websocket/manager";
import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

import AlertStatus from "@/shared/models/AlertStatus";
import { MessageType } from "@/shared/socket/MessageType";

class AlertService {
    create(type: string, provider: string, payload: unknown, priority = 0) {
        const id = randomUUID();

        AlertRepository.create({
            id,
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

        return this.create(alert.type, alert.provider, alert.payload, alert.priority);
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

    handleFollow(user: string) {
        this.create(
            "follow",

            "dashboard",

            {
                user
            }
        );
    }

    handleSubscribe(
        user: string,

        options?: {
            months?: number;
            tier?: string;
            count?: number;
        }
    ) {
        this.create(
            "subscribe",

            "dashboard",

            {
                user,
                months: options?.months ?? 1,
                tier: options?.tier ?? "1"
            }
        );
    }

    handleRaid(
        user: string,

        viewers: number
    ) {
        this.create(
            "raid",

            "dashboard",

            {
                user,
                viewers
            }
        );
    }

    handleDonation(
        user: string,

        amount: number,

        currency = "€"
    ) {
        this.create(
            "donation",

            "dashboard",

            {
                user,
                amount,
                currency
            }
        );
    }

    handleCheer(
        user: string,

        bits: number
    ) {
        this.create(
            "cheer",

            "dashboard",

            {
                user,
                bits
            }
        );
    }

    handleSubscribeGift(
        user: string,

        count: number
    ) {
        this.create(
            "subscribe-gifted",

            "dashboard",

            {
                user,
                count
            }
        );
    }

    handleSubscribePrime(
        user: string,
        options?: {
            months?: number;
            tier?: string;
        }
    ) {
        this.create(
            "subscribe-prime",

            "dashboard",

            {
                user,
                months: options?.months ?? 1,
                tier: options?.tier ?? "1"
            }
        );
    }
}

export default new AlertService();
