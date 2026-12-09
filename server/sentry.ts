// server/sentry.ts

import * as Sentry from "@sentry/node";

import { AppConfig } from "@/config/app";

/**
 * Sentry del backend: sus errores, también los no capturados. Solo el compilado de la app instalada ("production");
 * ejecutado desde TypeScript (tsx, desarrollo) queda apagado, para que no lleguen los errores de lo que se está editando.
 */
if (AppConfig.sentry.dsn && !__filename.endsWith(".ts")) {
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
