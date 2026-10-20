// server/alerts/AlertScheduler.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";
import manager from "@/server/infrastructure/websocket/manager";

import { sleep } from "@/s.utils/util";
import AlertEngine from "./AlertEngine";

class AlertScheduler implements Lifecycle {
    private running = false;

    private paused = true;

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

        console.log("🛑 AlertScheduler cerrado");
    }

    pause() {
        this.paused = true;
    }

    resume() {
        this.paused = false;
    }

    isPaused() {
        return this.paused;
    }

    private async run() {
        while (this.running) {
            try {
                await this.tick();
            } catch (error) {
                console.error("[AlertScheduler] Error:", error);
            }

            await sleep(100);
        }
    }

    private async tick() {
        if (this.paused) {
            return;
        }

        if (!manager.hasAlertOverlayClient()) {
            return;
        }

        const playing = AlertRepository.playing();

        if (playing) {
            return;
        }

        const next = AlertRepository.nextPending();

        if (!next) {
            return;
        }

        await AlertEngine.play(next.id);
    }
}

export default new AlertScheduler();
