import { randomUUID } from "node:crypto";

import AlertRepository from "../repositories/AlertRepository";

import AlertStatus from "../../shared/models/AlertStatus";

class AlertService {
    create(
        type: string,

        provider: string,

        payload: unknown,

        priority = 0
    ) {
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
}

export default new AlertService();
