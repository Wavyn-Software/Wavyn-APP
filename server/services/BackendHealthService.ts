// server/services/BackendHealthService.ts

import BackendConfig from "@/config/backend";
import type { Lifecycle } from "@/server/core/Lifecycle";
import ApplicationEventBus from "@/server/events/ApplicationEventBus";

import type { BackendStatus } from "@/shared/models/ApplicationStatus";

/** Cada cuánto se comprueba la API; más a menudo mientras no responde. */
const CHECK_INTERVAL_MS = 60_000;
const RETRY_INTERVAL_MS = 20_000;
const TIMEOUT_MS = 8000;

/**
 * Conexión entre Wavyn y su API (server-backend: actualizaciones, OAuth, webhooks de Kick...). Se comprueba al arrancar,
 * periódicamente y desde el dashboard; el estado va en ApplicationStatus.
 */
class BackendHealthService implements Lifecycle {
    private status: BackendStatus = { state: "checking", latencyMs: null, checkedAt: null, error: null };
    private timer: ReturnType<typeof setTimeout> | null = null;
    private running: Promise<void> | null = null;
    private stopped = true;

    initialize() {
        this.stopped = false;
        void this.check();
    }

    shutdown() {
        this.stopped = true;

        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
    }

    getStatus(): BackendStatus {
        return { ...this.status };
    }

    /** Comprueba la API ahora (si ya se está comprobando, espera a esa comprobación). */
    check(): Promise<void> {
        this.running ??= this.run().finally(() => {
            this.running = null;
        });

        return this.running;
    }

    private async run() {
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;

        const startedAt = Date.now();
        let next: BackendStatus;

        try {
            const response = await fetch(`${BackendConfig.url}/health`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            next = { state: "online", latencyMs: Date.now() - startedAt, checkedAt: Date.now(), error: null };
        } catch (error) {
            // El detalle técnico, al log; en el dashboard, un mensaje para el usuario.
            if (this.status.state !== "offline") {
                console.warn("[Backend] La API no responde:", error instanceof Error ? error.message : error);
            }

            next = {
                state: "offline",
                latencyMs: null,
                checkedAt: Date.now(),
                error: "No se puede conectar con la API de Wavyn. Se volverá a intentar automáticamente."
            };
        }

        const changed = next.state !== this.status.state;

        if (changed && next.state === "online" && this.status.state === "offline") {
            console.info("[Backend] La API vuelve a responder.");
        }

        this.status = next;

        // La latencia y la hora cambian en cada comprobación: se avisa a los paneles solo si cambia el estado.
        if (changed) {
            ApplicationEventBus.publishStatusChanged();
        }

        if (!this.stopped) {
            this.timer = setTimeout(() => void this.check(), next.state === "online" ? CHECK_INTERVAL_MS : RETRY_INTERVAL_MS);
            this.timer.unref?.();
        }
    }
}

export default new BackendHealthService();
