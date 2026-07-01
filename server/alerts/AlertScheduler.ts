import AlertRepository from "@/server/repositories/AlertRepository";

import AlertEngine from "./AlertEngine";

export default class AlertScheduler {
    start() {
        setInterval(async () => {
            // ¿Ya hay una alerta reproduciéndose?
            if (AlertRepository.playing()) return;

            // Buscar siguiente pendiente
            const next = AlertRepository.nextPending();

            if (!next) return;

            await AlertEngine.play(next.id);
        }, 100);
    }
}
