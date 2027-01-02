// src/components/Layout/ExternalLinkHandler.tsx

import { useEffect } from "react";

import { isPointsUrl } from "@wavyn/core/lib/chat/twitchPoints";
import openExternal from "@/lib/openExternal";
import { inAppWindow, isLoginUrl } from "@/lib/startLogin";

/** Enlace navegable: con `href` real (no solo un ancla `#...`) y protocolo http(s). */
function resolveLink(target: EventTarget | null): string | null {
    if (!(target instanceof Element)) return null;

    const anchor = target.closest("a[href]");
    if (!anchor || anchor.hasAttribute("download")) return null;

    const href = anchor.getAttribute("href") ?? "";
    if (!href || href.startsWith("#")) return null;

    try {
        const url = new URL(href, window.location.href);
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        return url.toString();
    } catch {
        return null;
    }
}

/**
 * Hace que todos los enlaces de los paneles se abran en el navegador predeterminado.
 *
 * Los paneles se incrustan como docks de OBS, cuyo navegador abre los enlaces en
 * ventanas nuevas dentro de OBS (o navega el propio dock). Se intercepta el clic en
 * fase de captura y solo se cancela la acción por defecto, de modo que los `onClick`
 * propios de cada enlace siguen ejecutándose (y `next/link` respeta `defaultPrevented`).
 */
export default function ExternalLinkHandler() {
    useEffect(() => {
        const onClick = (event: MouseEvent) => {
            // Clic izquierdo o central.
            if (event.button !== 0 && event.button !== 1) return;

            const url = resolveLink(event.target);
            if (!url) return;

            // En la ventana de Wavyn, los inicios de sesión se abren en una ventana de la app.
            if (inAppWindow() && isLoginUrl(url)) return;

            event.preventDefault();
            void openExternal(url);
        };

        const originalOpen = window.open;

        window.open = (url?: string | URL, ...rest) => {
            if (url === undefined || url === "") return originalOpen.call(window, url, ...rest);
            // Y el chat de Twitch con los puntos
            const inApp = isLoginUrl(url.toString()) || isPointsUrl(url.toString());
            if (inAppWindow() && inApp) return originalOpen.call(window, url, ...rest);

            void openExternal(url.toString());
            return null;
        };

        window.addEventListener("click", onClick, true);
        window.addEventListener("auxclick", onClick, true);

        return () => {
            window.removeEventListener("click", onClick, true);
            window.removeEventListener("auxclick", onClick, true);
            window.open = originalOpen;
        };
    }, []);

    return null;
}
