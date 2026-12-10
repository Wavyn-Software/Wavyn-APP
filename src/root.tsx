// src/root.tsx

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@/styles/main.scss";

import * as Sentry from "@sentry/react";
import { type PropsWithChildren, useEffect } from "react";
import { isRouteErrorResponse, Links, type LinksFunction, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";

import AppReloadListener from "@/components/Layout/AppReloadListener";
import AppTooltip from "@/components/Layout/AppTooltip";
import PagePresence from "@/components/Layout/PagePresence";
import PlatformDisconnectListener from "@/components/Layout/PlatformDisconnectListener";
import AlertProvider from "@/core/alerts/AlertProvider";
import SocketProvider from "@/core/socket/SocketProvider";
import { ToastProvider } from "@/core/toast/ToastContext";
import getMetadata from "@/lib/getMetadata";

export const links: LinksFunction = () => [{ rel: "icon", type: "image/png", href: "/icon.png" }];

/** El documento de todas las páginas (también el que se genera en el build: la aplicación es una SPA). */
export function Layout({ children }: Readonly<PropsWithChildren>) {
    return (
        <html lang="es" className="h-full antialiased">
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <title>Wavyn - APP</title>
                <Meta />
                <Links />
            </head>
            <body className="min-h-full flex flex-col">
                {children}
                <ScrollRestoration />
                <Scripts />
            </body>
        </html>
    );
}

/** El título y la descripción de cada ruta (src/lib/getMetadata.ts). */
function useRouteMetadata() {
    const { pathname } = useLocation();

    useEffect(() => {
        const appMetadata = getMetadata(pathname);

        document.title = appMetadata.title;

        let description = document.querySelector('meta[name="description"]');

        if (!description) {
            description = document.createElement("meta");

            description.setAttribute("name", "description");

            document.head.appendChild(description);
        }

        description.setAttribute("content", appMetadata.description);
    }, [pathname]);
}

export default function App() {
    useRouteMetadata();

    return (
        <>
            <AppReloadListener />
            {/* Para que el launcher no abra otra ventana si ya hay una abierta. */}
            <PagePresence />
            {/* Sustituye los title nativos de toda la aplicación. */}
            <AppTooltip />

            <AlertProvider>
                <SocketProvider>
                    <ToastProvider>
                        <PlatformDisconnectListener />
                        <Outlet />
                    </ToastProvider>
                </SocketProvider>
            </AlertProvider>
        </>
    );
}

/** Mientras se carga la página (la SPA aún no ha arrancado): vacío, como el overlay de OBS que la muestra. */
export function HydrateFallback() {
    return null;
}

/** Un error que rompe toda la página: a Sentry, y un mensaje sin los proveedores (puede ser uno de ellos el que falla). */
export function ErrorBoundary({ error }: Readonly<{ error: unknown }>) {
    useEffect(() => {
        if (!isRouteErrorResponse(error)) Sentry.captureException(error);
    }, [error]);

    const notFound = isRouteErrorResponse(error) && error.status === 404;

    return (
        <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
            <h1 className="text-xl font-semibold">{notFound ? "Página no encontrada" : "Ha ocurrido un error inesperado"}</h1>
            {notFound ? (
                <a className="underline" href="/">
                    Volver al inicio
                </a>
            ) : (
                <button type="button" className="underline" onClick={() => window.location.reload()}>
                    Recargar la página
                </button>
            )}
        </main>
    );
}
