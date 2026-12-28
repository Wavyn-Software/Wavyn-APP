// src/hooks/useFonts.ts
import { useEffect, useMemo, useState } from "react";

import { t } from "@wavyn/core/i18n";
import type { Font } from "@/shared/fonts/Font";
import ServicesConfig from "@/config/services";

export default function useFonts() {
    const [fonts, setFonts] = useState<Font[]>([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            try {
                setLoading(true);

                setError(null);

                const response = await fetch(ServicesConfig.fontsource.api, {
                    signal: controller.signal
                });

                if (!response.ok) {
                    throw new Error(t("app.fonts.errorLoadingTheFonts", { status: response.status }));
                }

                const data = (await response.json()) as Font[];

                setFonts(data);
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") {
                    return;
                }

                console.error("Error cargando Fontsource:", error);

                setError(t("app.fonts.couldntLoadTheFonts"));
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => {
            controller.abort();
        };
    }, []);

    const orderedFonts = useMemo(() => [...fonts].sort((a, b) => a.family.localeCompare(b.family)), [fonts]);

    return {
        fonts: orderedFonts,

        loading,

        error
    };
}
