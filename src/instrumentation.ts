import * as Sentry from "@sentry/nextjs";

/**
 * Se ejecuta una vez al arrancar el servidor de Next.js, antes de atender peticiones: arranca Sentry. (Next.js solo
 * busca este archivo en src/, junto a src/app.)
 */
export async function register() {
    await import("./sentry.server.config");
}

/** Los errores de los Server Components, las rutas de la API y el proxy. */
export const onRequestError = Sentry.captureRequestError;
