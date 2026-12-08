import * as Sentry from "@sentry/nextjs";

/**
 * Se ejecuta una vez al arrancar el servidor de Next.js, antes de atender peticiones (Next.js solo busca este archivo en
 * src/, junto a src/app): arranca Sentry y conecta el notificador del estado de la aplicación con el backend.
 */
export async function register() {
    await import("./sentry.server.config");

    // El notificador usa módulos de Node (ws, crypto): no se carga en el runtime Edge. Tampoco en el build: espera al
    // WebSocket del backend, que entonces no está en marcha, y el build no terminaría
    if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
        const { default: ApplicationNotifier } = await import("@/server/services/ApplicationNotifier");

        await ApplicationNotifier.initialize();
    }
}

/** Los errores de los Server Components, las rutas de la API y el proxy. */
export const onRequestError = Sentry.captureRequestError;
