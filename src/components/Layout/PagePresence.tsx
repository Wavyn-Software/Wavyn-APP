// src/components/Layout/PagePresence.tsx

"use client";

import { useEffect } from "react";

const PRESENCE_URL = "/api/app-presence";

// Mientras la aplicación responde, y mientras no (cerrada durante una actualización o un reinicio): vuelve cuanto antes.
const PING_INTERVAL_MS = 15_000;
const RETRY_INTERVAL_MS = 3_000;

/**
 * Solo cuentan las ventanas del navegador: no los overlays (fuentes de navegador de OBS) ni los paneles acoplados en OBS,
 * que no son una ventana que el launcher pudiera abrir.
 */
function isBrowserWindow(): boolean {
    return !("obsstudio" in globalThis) && !document.querySelector(".overlay-root");
}

/**
 * Le dice a la aplicación que esta página está abierta (server/services/OpenPagesService.ts), para que el launcher no abra
 * otra ventana al arrancar (al reiniciar, actualizar o volver a abrir la aplicación). La página se recarga sola cuando la
 * aplicación vuelve a responder con otra versión (SocketProvider).
 */
export default function PagePresence() {
    useEffect(() => {
        if (!isBrowserWindow()) return;

        const id = crypto.randomUUID();
        let timer: ReturnType<typeof setTimeout> | null = null;
        let stopped = false;

        const ping = async () => {
            let ok = false;

            try {
                const response = await fetch(PRESENCE_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id }),
                    cache: "no-store"
                });

                ok = response.ok;
            } catch {
                // La aplicación está cerrada (una actualización, un reinicio): se vuelve a intentar enseguida.
            }

            if (!stopped) timer = setTimeout(() => void ping(), ok ? PING_INTERVAL_MS : RETRY_INTERVAL_MS);
        };

        // Al cerrar o recargar la pestaña deja de contar en el momento, no cuando caduca.
        const onPageHide = () => navigator.sendBeacon(PRESENCE_URL, JSON.stringify({ id, closed: true }));

        // De vuelta desde la caché del navegador (atrás/adelante): vuelve a estar abierta.
        const onPageShow = (event: PageTransitionEvent) => {
            if (!event.persisted) return;

            if (timer) clearTimeout(timer);

            void ping();
        };

        globalThis.addEventListener("pagehide", onPageHide);
        globalThis.addEventListener("pageshow", onPageShow);

        void ping();

        return () => {
            stopped = true;

            if (timer) clearTimeout(timer);

            globalThis.removeEventListener("pagehide", onPageHide);
            globalThis.removeEventListener("pageshow", onPageShow);

            onPageHide();
        };
    }, []);

    return null;
}
