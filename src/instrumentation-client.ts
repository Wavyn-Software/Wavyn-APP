import * as Sentry from "@sentry/nextjs";

import { SENTRY_DSN, SENTRY_ENVIRONMENT, TRACES_SAMPLE_RATE } from "@/lib/sentry";

/** Sentry de las páginas (el panel y los overlays de OBS): sus errores y las trazas de carga y navegación. */
if (SENTRY_DSN) {
    Sentry.init({
        dsn: SENTRY_DSN,
        environment: SENTRY_ENVIRONMENT,
        tracesSampleRate: TRACES_SAMPLE_RATE,
        initialScope: { tags: { process: "page" } }
    });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
