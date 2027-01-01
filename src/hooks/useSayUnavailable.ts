// src/hooks/useSayUnavailable.ts

import { useEffect, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { apiRequest } from "@wavyn/core/lib/api";

const REFRESH_MS = 5000;

type Reason = "disabled" | "overlayClosed";

/** Por qué no se puede usar ahora /say (el texto a voz está desactivado o su overlay no está abierto), si no se puede. */
export default function useSayUnavailable(): string | undefined {
    const [reason, setReason] = useState<Reason | null>(null);

    useEffect(() => {
        let closed = false;

        async function refresh() {
            if (document.hidden) return;

            try {
                const answer = await apiRequest<{ unavailable: Reason | null }>("/api/tts/status");
                if (!closed) setReason(answer.unavailable);
            } catch {
                // La aplicación se está cerrando o actualizando: al usarlo, dirá lo que pasa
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
    }, []);

    if (!reason) return undefined;

    return reason === "disabled" ? t("app.multiChat.sayDisabled") : t("app.multiChat.sayOverlayClosed");
}
