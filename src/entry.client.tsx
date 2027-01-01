import { onlyIfAllowed, withoutSessions } from "@wavyn/core/lib/errorReports";
import * as Sentry from "@sentry/react";
import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";

import { SENTRY_DSN, SENTRY_ENVIRONMENT, SENTRY_RELEASE, TRACES_SAMPLE_RATE } from "@/lib/sentry";

/** Sentry de las páginas (el panel y los overlays de OBS): sus errores y las trazas de carga y navegación. */
if (SENTRY_DSN) {
    Sentry.init({
        dsn: SENTRY_DSN,
        release: SENTRY_RELEASE,
        environment: SENTRY_ENVIRONMENT,
        tracesSampleRate: TRACES_SAMPLE_RATE,
        integrations: defaults => [...withoutSessions(defaults), Sentry.browserTracingIntegration()],
        beforeSend: onlyIfAllowed,
        // Ni siquiera cuántos no se han enviado
        sendClientReports: false,
        beforeSendTransaction: onlyIfAllowed,
        initialScope: { tags: { process: "page" } }
    });
}

startTransition(() => {
    hydrateRoot(
        document,
        <StrictMode>
            <HydratedRouter />
        </StrictMode>
    );
});
