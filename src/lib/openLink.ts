// src/lib/openLink.ts

import { isPointsUrl } from "@wavyn/core/lib/chat/twitchPoints";

import openExternal from "@/lib/openExternal";
import { inAppWindow, isLoginUrl } from "@/lib/startLogin";

/** Las páginas de las plataformas donde se hace algo del canal, y el tamaño de su ventana. */
const PLATFORM_PAGES = [
    { url: /^https:\/\/(www\.twitch\.tv|kick\.com)\/popout\//, size: "width=460,height=760" },
    { url: /^https:\/\/dashboard\.(twitch\.tv|kick\.com)(\/|$)/, size: "width=1200,height=800" }
];

const findPage = (url: string) => PLATFORM_PAGES.find(page => page.url.test(url));

/** Si la página está en un dock de OBS: su navegador añade `window.obsstudio`. */
const inObsDock = () => typeof window !== "undefined" && "obsstudio" in window;

/**
 * Si una página se abre en una ventana propia, y no en el navegador. En un dock de OBS, las de las plataformas: la ventana es
 * de OBS. En la ventana de Wavyn, los inicios de sesión y los puntos de Twitch (desktop/src/window.rs). Conectar una cuenta
 * desde OBS sigue en el navegador: Google no deja iniciar sesión dentro de otros programas.
 */
export function opensInWindow(url: string): boolean {
    if (inObsDock()) return findPage(url) !== undefined;

    return inAppWindow() && (isLoginUrl(url) || isPointsUrl(url));
}

/** Abre un enlace: en una ventana si es de las de `opensInWindow`, o si no (o si no se puede) en el navegador. */
export default function openLink(url: string) {
    const opened = opensInWindow(url) && window.open(url, "wavyn-platform", `popup,${findPage(url)?.size ?? ""}`);

    if (!opened) void openExternal(url);
}
