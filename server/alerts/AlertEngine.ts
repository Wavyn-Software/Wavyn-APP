// server/alerts/AlertEngine.ts

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

import manager from "@/server/infrastructure/websocket/manager";

import { MessageType } from "@/shared/socket/MessageType";

import TemplateService from "@/server/services/TemplateService";

import AlertPlayer from "./AlertPlayer";

export default class AlertEngine {
    private static readonly AUDIO_TIMEOUT = 60_000;

    private static readonly audioResolvers = new Map<string, () => void>();

    static async play(id: string) {
        const alert = AlertRepository.get(id);

        if (!alert) {
            return;
        }

        AlertRepository.setPlaying(alert.id);

        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        const view = TemplateService.build(alert);

        const audioEnded = AlertEngine.waitForAudio(alert.id);

        manager.broadcast({
            type: MessageType.AlertShow,

            data: view
        });

        await Promise.all([AlertPlayer.wait(view.duration), audioEnded]);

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

    static audioEnded(id: string) {
        const resolve = AlertEngine.audioResolvers.get(id);

        if (!resolve) {
            return;
        }

        resolve();
    }

    private static waitForAudio(id: string): Promise<void> {
        return new Promise(resolve => {
            const timeout = setTimeout(() => {
                AlertEngine.audioResolvers.delete(id);

                resolve();
            }, AlertEngine.AUDIO_TIMEOUT);

            AlertEngine.audioResolvers.set(id, () => {
                clearTimeout(timeout);

                AlertEngine.audioResolvers.delete(id);

                resolve();
            });
        });
    }
}
