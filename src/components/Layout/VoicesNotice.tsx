// src/components/Layout/VoicesNotice.tsx

import { TriangleAlert } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router";

import { t } from "@wavyn/core/i18n";
import { apiRequest } from "@wavyn/core/lib/api";

const REFRESH_MS = 60_000;
/** Las páginas de la aplicación y los paneles, no los overlays (como BACKGROUND_SCRIPT, root.tsx). */
const APP_PAGES = /^\/($|(dashboard|settings|update|changelog|controls|panel|config|custom)(\/|$))/;
const TTS_PAGES = /^\/(panel|config)\/tts(\/|$)/;
const BLOCKS_URL = "https://hayahora.futbol";

type Problem = "laliga" | "down";

/**
 * El aviso fijo, encima de la cabecera, de que el servicio de las voces no responde o está bloqueado por LaLiga
 * (desktop/src/server/voices.rs). Solo si algo lee en voz alta (el texto a voz o una alerta) y en la página del texto a voz.
 */
export default function VoicesNotice() {
    const { pathname } = useLocation();
    const shown = APP_PAGES.test(pathname);
    const always = TTS_PAGES.test(pathname);

    const [problem, setProblem] = useState<Problem | null>(null);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!shown) return;

        let closed = false;

        async function refresh() {
            if (document.hidden) return;

            try {
                const answer = await apiRequest<{ problem: Problem | null }>(`/api/tts/service${always ? "?always=1" : ""}`);
                if (!closed) setProblem(answer.problem);
            } catch {
                // La aplicación se está cerrando o actualizando
            }
        }

        void refresh();

        const timer = setInterval(() => void refresh(), REFRESH_MS);
        document.addEventListener("visibilitychange", refresh);

        return () => {
            closed = true;
            clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
        };
    }, [shown, always]);

    const visible = shown && problem !== null;

    // Las páginas ocupan toda la ventana: se les quita lo que mide el aviso
    useLayoutEffect(() => {
        const element = ref.current;
        if (!visible || !element) return;

        const root = document.documentElement;
        const measure = () => root.style.setProperty("--app-notice-height", `${element.offsetHeight}px`);
        const observer = new ResizeObserver(measure);

        measure();
        observer.observe(element);

        return () => {
            observer.disconnect();
            root.style.removeProperty("--app-notice-height");
        };
    }, [visible]);

    if (!visible) return null;

    return (
        <div
            ref={ref}
            className="voices-notice"
            role="status"
        >
            <TriangleAlert size={16} />

            <p>
                {problem === "laliga" ? t("app.voices.laliga") : t("app.voices.down")}{" "}
                {problem === "laliga" && (
                    <a
                        href={BLOCKS_URL}
                        target="_blank"
                        rel="noreferrer"
                    >
                        {t("app.voices.more")}
                    </a>
                )}
            </p>
        </div>
    );
}
