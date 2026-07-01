import { randomUUID } from "node:crypto";

import AlertRepository from "../repositories/AlertRepository";

import AlertStatus from "../database/models/AlertStatus";

class AlertService {
    follow(user: string) {
        AlertRepository.create({
            id: randomUUID(),

            type: "follow",

            provider: "dashboard",

            payload: {
                user
            },

            status: AlertStatus.Pending,

            priority: 0,

            created_at: Date.now(),

            started_at: null,

            finished_at: null
        });
    }
}

export default new AlertService();
