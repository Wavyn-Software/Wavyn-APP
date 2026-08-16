// server/alerts/AlertEngine.ts

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

import manager from "@/server/infrastructure/websocket/manager";

import AlertPlayer from "./AlertPlayer";

import { MessageType } from "@/shared/socket/MessageType";

import TemplateService from "@/server/services/TemplateService";

export default class AlertEngine {
    static async play(id: string) {
        const alert = AlertRepository.get(id);

        if (!alert) return;

        AlertRepository.setPlaying(alert.id);

        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        const view = TemplateService.build(alert);

        manager.broadcast({
            type: MessageType.AlertShow,

            data: view
        });

        await AlertPlayer.wait(view.duration);

        if (alert.provider === "DashboardTest" || alert.provider === "StreamElementsTest") {
            AlertRepository.remove(alert.id);
        } else {
            AlertRepository.setCompleted(alert.id);
        }

        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        manager.broadcast({
            type: MessageType.AlertEnd,

            data: {
                id: alert.id
            }
        });
    }
}
