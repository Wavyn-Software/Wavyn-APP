// server/services/AlertService.ts

import { randomUUID } from "node:crypto";

import AlertRepository from "../repositories/AlertRepository";
import manager from "@/server/websocket/manager";

import AlertStatus from "../../shared/models/AlertStatus";
import { MessageType } from "@/shared/socket/MessageType";

class AlertService {
    create(type: string, provider: string, payload: unknown, priority = 0) {
        AlertRepository.create({
            id: randomUUID(),
            type,
            provider,
            payload,
            status: AlertStatus.Pending,
            priority,
            created_at: Date.now(),
            started_at: null,
            finished_at: null
        });

        // La cola ha cambiado: actualizar los clientes.
        manager.broadcast({
            type: MessageType.AlertsUpdated,
            data: {}
        });
    }

    replay(id: string) {
        const alert = AlertRepository.get(id);

        if (!alert) {
            return null;
        }

        return this.create(
            alert.type,

            alert.provider,

            alert.payload,

            alert.priority
        );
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
            isPrime?: boolean;
            isGifted?: boolean;
            isResub?: boolean;
            count?: number;
        }
    ) {
        this.create(
            "subscribe",

            "dashboard",

            {
                user,
                months: options?.months ?? 1,
                tier: options?.tier ?? "1",
                isPrime: options?.isPrime ?? false,
                isGifted: options?.isGifted ?? false,
                isResub: options?.isResub ?? false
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

        amount: string
    ) {
        this.create(
            "donation",

            "dashboard",

            {
                user,
                amount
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
}

export default new AlertService();
