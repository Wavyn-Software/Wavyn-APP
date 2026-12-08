/**
 * Lo que comparten el servidor de Next.js y las páginas de su configuración de Sentry (src/sentry.server.config.ts y
 * src/instrumentation-client.ts). El DSN lo escribe next.config.ts en el código (config/app.ts), y la release
 * (wavyn-app@<versión>) la pone el build. Sin DSN, Sentry queda apagado.
 */

export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? "";

export const SENTRY_ENVIRONMENT = process.env.NODE_ENV === "production" ? "production" : "development";

/** Todas las trazas en desarrollo; una de cada diez en la app. */
export const TRACES_SAMPLE_RATE = SENTRY_ENVIRONMENT === "production" ? 0.1 : 1;
