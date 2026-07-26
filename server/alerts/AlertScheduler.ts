// server/alerts/AlertScheduler.ts
import AlertRepository from "@/server/repositories/AlertRepository";

import AlertEngine from "./AlertEngine";

export default class AlertScheduler {
    private running = false;

    async start() {
        if (this.running) return;

        this.running = true;

        console.log("🚀 AlertScheduler iniciado");

        while (this.running) {
            try {
                await this.tick();
            } catch (error) {
                console.error(error);
            }

            await this.sleep(100);
        }
    }

    stop() {
        this.running = false;
    }

    private async tick() {
        // ¿Hay alguna alerta reproduciéndose?
        const playing = AlertRepository.playing();

        if (playing) return;

        // Buscar la siguiente pendiente
        const next = AlertRepository.nextPending();

        if (!next) return;

        await AlertEngine.play(next.id);
    }

    private sleep(ms: number) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
