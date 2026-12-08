"use client";

import * as Sentry from "@sentry/nextjs";
import NextError from "next/error";
import { useEffect } from "react";

/** Un error que rompe toda la página (también el layout raíz): a Sentry, y la página de error de Next.js. */
export default function GlobalError({ error }: Readonly<{ error: Error & { digest?: string } }>) {
    useEffect(() => {
        Sentry.captureException(error);
    }, [error]);

    return (
        <html lang="es">
            <body>
                {/* El App Router no tiene código de estado para estos errores: 0 muestra el mensaje genérico */}
                <NextError statusCode={0} />
            </body>
        </html>
    );
}
