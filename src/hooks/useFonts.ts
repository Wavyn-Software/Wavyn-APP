// src/hooks/useFonts.ts
"use client";

import { useEffect, useMemo, useState } from "react";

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
                    throw new Error(`Error ${response.status} cargando las tipografías.`);
                }

                const data = (await response.json()) as Font[];

                setFonts(data);
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") {
                    return;
                }

                console.error("Error cargando Fontsource:", error);

                setError("No se pudieron cargar las tipografías.");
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
