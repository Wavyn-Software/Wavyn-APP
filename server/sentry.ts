// server/sentry.ts

import * as Sentry from "@sentry/node";

import { AppConfig } from "@/config/app";

/**
 * Sentry del backend: sus errores, también los no capturados. Ejecutado desde TypeScript (tsx, desarrollo) es
 * "development"; el compilado de la app instalada, "production".
 */
if (AppConfig.sentry.dsn) {
    Sentry.init({
        dsn: AppConfig.sentry.dsn,
        release: AppConfig.sentry.release,
        environment: __filename.endsWith(".ts") ? "development" : "production",
        initialScope: { tags: { process: "backend" } }
    });
}

/** Envía un error a Sentry y espera a que salga (antes de cerrar el proceso). */
export async function reportFatalError(error: unknown): Promise<void> {
    Sentry.captureException(error);
    await Sentry.flush(2000);
}
