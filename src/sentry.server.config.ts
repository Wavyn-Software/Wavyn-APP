import * as Sentry from "@sentry/nextjs";

import { SENTRY_DSN, SENTRY_ENVIRONMENT, TRACES_SAMPLE_RATE } from "@/lib/sentry";

/** Sentry del servidor de Next.js, arrancado por src/instrumentation.ts. Sin DSN, queda apagado. */
if (SENTRY_DSN) {
    Sentry.init({
        dsn: SENTRY_DSN,
        environment: SENTRY_ENVIRONMENT,
        tracesSampleRate: TRACES_SAMPLE_RATE,
        initialScope: { tags: { process: "next" } }
    });
}
