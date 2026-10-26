// server/modules/alerts/AlertScheduler.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";
import manager from "@/server/infrastructure/websocket/manager";

import AlertEngine from "./AlertEngine";

/**
 * Comprobación de respaldo por si cambia la cola sin pasar por `notify()`
 * (p. ej. una alerta escrita en la base de datos por otro proceso).
 */
const FALLBACK_INTERVAL = 2000;

class AlertScheduler implements Lifecycle {
    private running = false;

    private paused = true;

    private wake: (() => void) | null = null;

    initialize() {
        if (this.running) {
            return;
        }

        this.running = true;
        this.paused = true;

        AlertRepository.resetPlaying();

        console.log("🚀 AlertScheduler iniciado");
        console.log("⏸️ Alertas pausadas");

        void this.run();
    }

    async shutdown() {
        this.running = false;

        this.notify();

        console.log("🛑 AlertScheduler cerrado");
    }

    pause() {
        this.paused = true;
    }

    resume() {
        this.paused = false;

        this.notify();
    }

    isPaused() {
        return this.paused;
    }

    /**
     * Despierta al scheduler: hay una alerta nueva, se ha reanudado
     * la cola o se ha conectado el overlay.
     */
    notify() {
        this.wake?.();
    }

    private waitForChange() {
        return new Promise<void>(resolve => {
            const timeout = setTimeout(() => this.wake?.(), FALLBACK_INTERVAL);

            this.wake = () => {
                clearTimeout(timeout);

                this.wake = null;

                resolve();
            };
        });
    }

    private async run() {
        while (this.running) {
            try {
                // Tras reproducir una alerta se vuelve a comprobar en seguida por si hay más.
                if (await this.tick()) {
                    continue;
                }
            } catch (error) {
                console.error("[AlertScheduler] Error:", error);
            }

            await this.waitForChange();
        }
    }

    /**
     * Reproduce la siguiente alerta pendiente, si se puede.
     * Devuelve `true` si ha reproducido alguna.
     */
    private async tick() {
        if (this.paused || !manager.hasAlertOverlayClient() || AlertRepository.playing()) {
            return false;
        }

        const next = AlertRepository.nextPending();

        if (!next) {
            return false;
        }

        await AlertEngine.play(next.id);

        return true;
    }
}

export default new AlertScheduler();
