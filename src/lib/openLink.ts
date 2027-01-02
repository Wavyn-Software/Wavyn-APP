// src/lib/openLink.ts

import { isPlatformPage, openPage } from "@wavyn/core/lib/platformPages";

import openExternal from "@/lib/openExternal";
import { inAppWindow, isLoginUrl } from "@/lib/startLogin";

/** Si la página está en un dock de OBS: su navegador añade `window.obsstudio`. */
const inObsDock = () => typeof window !== "undefined" && "obsstudio" in window;

/**
 * Si una página se abre en una ventana propia (de Wavyn, desktop/platform.rs de Wavyn-Core, o de OBS) y no en el navegador: las de las
 * plataformas, y en la de Wavyn también los inicios de sesión. Desde OBS, conectar una cuenta sigue en el navegador: Google
 * no deja iniciar sesión dentro de otros programas.
 */
export function opensInWindow(url: string): boolean {
    return (isPlatformPage(url) && (inObsDock() || inAppWindow())) || (inAppWindow() && isLoginUrl(url));
}

/** Abre una página de una plataforma en su ventana; lo demás, o si no se puede, en el navegador. */
export default function openLink(url: string) {
    const opened = isPlatformPage(url) && opensInWindow(url) && openPage(url);

    if (!opened) void openExternal(url);
}
