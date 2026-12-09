/**
 * Lo que comparten el servidor de Next.js y las páginas de su configuración de Sentry (src/sentry.server.config.ts y
 * src/instrumentation-client.ts). El DSN lo escribe next.config.ts en el código (config/app.ts), y la release
 * (wavyn-app@<versión>) la pone el build. Sin DSN, Sentry queda apagado; y solo en producción: en desarrollo también,
 * para que no lleguen los errores de lo que se está editando.
 */

export const SENTRY_ENVIRONMENT = process.env.NODE_ENV === "production" ? "production" : "development";

export const SENTRY_DSN = SENTRY_ENVIRONMENT === "production" ? (process.env.NEXT_PUBLIC_SENTRY_DSN ?? "") : "";

/** Todas las trazas en desarrollo; una de cada diez en la app. */
export const TRACES_SAMPLE_RATE = SENTRY_ENVIRONMENT === "production" ? 0.1 : 1;
