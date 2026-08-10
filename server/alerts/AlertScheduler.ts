// server/alerts/AlertScheduler.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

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

            await this.sleep(100);
        }
    }

    private async tick() {
        if (this.paused) {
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

    private sleep(ms: number) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export default new AlertScheduler();
