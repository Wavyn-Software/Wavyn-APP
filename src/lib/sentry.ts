/**
 * Sentry de las páginas (src/entry.client.tsx). El DSN y la release (wavyn-app@<versión>) los escribe Vite en el código
 * (vite.config.ts, desde config/app.ts). Solo en el build de producción: en desarrollo queda apagado, para que no lleguen
 * los errores de lo que se está editando.
 */

export const SENTRY_ENVIRONMENT = import.meta.env.PROD ? "production" : "development";

export const SENTRY_DSN = import.meta.env.PROD ? __SENTRY_DSN__ : "";

export const SENTRY_RELEASE = __SENTRY_RELEASE__;

/** Una de cada diez trazas en la app. */
export const TRACES_SAMPLE_RATE = 0.1;
