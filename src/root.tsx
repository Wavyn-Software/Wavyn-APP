// src/root.tsx

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@/styles/main.scss";

import * as Sentry from "@sentry/react";
import { type PropsWithChildren, useEffect } from "react";
import {
    isRouteErrorResponse,
    Links,
    type LinksFunction,
    Meta,
    Outlet,
    Scripts,
    ScrollRestoration,
    useLocation
} from "react-router";

import { resolveLocale, setLocale, t } from "@wavyn/core/i18n";
import AppReloadListener from "@/components/Layout/AppReloadListener";
import AppTooltip from "@wavyn/core/components/Layout/AppTooltip";
import NotFoundPage from "@/components/Layout/NotFoundPage";
import PagePresence from "@/components/Layout/PagePresence";
import PlatformDisconnectListener from "@/components/Layout/PlatformDisconnectListener";
import AlertProvider from "@/core/alerts/AlertProvider";
import SocketProvider from "@/core/socket/SocketProvider";
import { ToastProvider } from "@wavyn/core/toast/ToastContext";
import { issueUrl } from "@wavyn/core/lib/project";
import { AppConfig } from "@/config/app";
import getMetadata from "@/lib/getMetadata";
import useEvent from "@/core/events/useEvent";
import { MessageType } from "@/shared/socket/MessageType";
import useTranslation from "@wavyn/core/i18n/useTranslation";

export const links: LinksFunction = () => [{ rel: "icon", type: "image/png", href: "/icon.png" }];

/**
 * El fondo oscuro ($bg) desde el primer momento, antes de que arranque la aplicación: sin él, la página se ve en blanco
 * mientras carga. Solo en las páginas de la aplicación y en los paneles; los overlays de OBS son transparentes.
 */
const BACKGROUND_SCRIPT = `if (/^\\/($|(dashboard|settings|update|changelog|panel|config|custom)(\\/|$))/.test(location.pathname))
    document.documentElement.style.background = "#080d16";`;

/** El documento de todas las páginas (también el que se genera en el build: la aplicación es una SPA). */
export function Layout({ children }: Readonly<PropsWithChildren>) {
    const { locale } = useTranslation();

    return (
        <html
            lang={locale}
            className="h-full antialiased"
            // El estilo que pone BACKGROUND_SCRIPT no está en el documento generado
            suppressHydrationWarning
        >
            <head>
                <meta charSet="utf-8" />
                <meta
                    name="viewport"
                    content="width=device-width, initial-scale=1"
                />
                <script dangerouslySetInnerHTML={{ __html: BACKGROUND_SCRIPT }} />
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
    const { locale } = useTranslation();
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
    }, [pathname, locale]);
}

/** El idioma se puede cambiar desde otra ventana: los overlays de OBS también lo reciben. */
function LanguageListener() {
    useEvent<{ language: string }>(MessageType.LanguageChanged, ({ language }) => setLocale(resolveLocale(language)));

    return null;
}

export default function App() {
    const { locale } = useTranslation();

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
                        <LanguageListener />
                        <PlatformDisconnectListener />
                        {/* Al cambiar de idioma se vuelve a montar la página: sus textos se piden al pintarla. */}
                        <Outlet key={locale} />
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

    if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

    return (
        <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
            <h1 className="text-xl font-semibold">{t("app.error.title")}</h1>
            <button
                type="button"
                className="underline"
                onClick={() => window.location.reload()}
            >
                {t("app.error.reload")}
            </button>
            <a
                className="underline"
                href={issueUrl("Wavyn-APP", "bug", AppConfig.version)}
                target="_blank"
                rel="noreferrer"
            >
                {t("project.reportBug")}
            </a>
        </main>
    );
}
