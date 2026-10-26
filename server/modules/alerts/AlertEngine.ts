// server/modules/alerts/AlertEngine.ts

import { setTimeout as wait } from "node:timers/promises";

import ResolverRegistry from "@/server/modules/alerts/resolvers/ResolverRegistry";

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

import manager from "@/server/infrastructure/websocket/manager";

import { isTestAlertProvider } from "@/shared/models/Alert";
import type { AlertView } from "@/shared/models/AlertView";
import { MessageType } from "@/shared/socket/MessageType";

export default class AlertEngine {
    private static readonly AUDIO_TIMEOUT = 60_000;

    private static readonly audioResolvers = new Map<string, () => void>();

    static async play(id: string) {
        const alert = AlertRepository.get(id);

        if (!alert) {
            return;
        }

        let view: AlertView;

        try {
            const resolver = ResolverRegistry.get(alert.type);

            if (!resolver) {
                throw new Error(`Resolver no encontrado para ${alert.type}`);
            }

            view = resolver.build(alert);
        } catch (error) {
            // Si no se puede mostrar, se da por terminada para no bloquear la cola.
            console.error(`[AlertEngine] No se pudo preparar la alerta ${alert.id}:`, error);
            AlertRepository.setCompleted(alert.id);
            return;
        }

        AlertRepository.setPlaying(alert.id);

        manager.broadcast({
            type: MessageType.AlertsUpdated,

            data: {}
        });

        const audioEnded = AlertEngine.waitForAudio(alert.id);

        manager.broadcast({
            type: MessageType.AlertShow,

            data: view
        });

        await Promise.all([wait(view.duration), audioEnded]);

        if (isTestAlertProvider(alert.provider)) {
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
