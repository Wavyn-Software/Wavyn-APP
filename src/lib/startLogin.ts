// src/lib/startLogin.ts

import openExternal from "@/lib/openExternal";

import type { Platform } from "@wavyn/core/shared/Platform";

/** Si la página está en la ventana de Wavyn (su webview tiene `window.ipc`), y no en un dock de OBS o en el navegador. */
export function inAppWindow(): boolean {
    return typeof window !== "undefined" && "ipc" in window;
}

/** El inicio de sesión de una plataforma: la app pasa a su página por el backend (desktop/src/server/api.rs, `oauth_start`). */
export const getLoginUrl = (platform: Platform | string) => `/api/${platform.toLowerCase()}/oauth/start`;

/** Si una URL es el inicio de sesión de una cuenta. */
export function isLoginUrl(url: string): boolean {
    try {
        const target = new URL(url, window.location.href);
        return target.origin === window.location.origin && /^\/api\/\w+\/oauth\/start$/.test(target.pathname);
    } catch {
        return false;
    }
}

/**
 * Abre el inicio de sesión de una plataforma: en la ventana de Wavyn, en una ventana de la app (se cierra sola al
 * conectar la cuenta); en un dock de OBS, en el navegador.
 */
export default function startLogin(platform: Platform) {
    const url = getLoginUrl(platform);

    if (inAppWindow()) {
        window.open(url, "_blank");
    } else {
        void openExternal(url);
    }
}
