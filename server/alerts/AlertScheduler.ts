// server/alerts/AlertScheduler.ts

import AlertRepository from "@/server/modules/alerts/repositories/AlertRepository";

import AlertEngine from "./AlertEngine";

class AlertScheduler {
    private running = false;

    private paused = true;

    async start() {
        if (this.running) return;

        this.running = true;

        // Cada arranque empieza siempre pausado.
        this.paused = true;

        // Si el servidor se cerró mientras una alerta estaba
        // reproduciéndose, devolverla a la cola.
        AlertRepository.resetPlaying();

        console.log("🚀 AlertScheduler iniciado");
        console.log("⏸️ Alertas pausadas");

        while (this.running) {
            try {
                await this.tick();
            } catch (error) {
                console.error(error);
            }

            await this.sleep(100);
        }
    }

    async initialize() {
        await this.start();
    }

    stop() {
        this.running = false;
    }

    shutdown() {
        this.stop();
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

    private async tick() {
        if (this.paused) {
            return;
        }

        const playing = AlertRepository.playing();

        if (playing) return;

        const next = AlertRepository.nextPending();

        if (!next) return;

        await AlertEngine.play(next.id);
    }

    private sleep(ms: number) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export default new AlertScheduler();
