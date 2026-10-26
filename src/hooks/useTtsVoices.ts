// src/hooks/useTtsVoices.ts

"use client";

import { useEffect, useState } from "react";

import { useToast } from "@/core/toast/ToastContext";

import type { TtsVoice } from "@/shared/models/TtsVoice";

export default function useTtsVoices() {
    const [voices, setVoices] = useState<TtsVoice[]>([]);

    const [loading, setLoading] = useState(true);

    const { error: errorToast } = useToast();

    useEffect(() => {
        async function load() {
            try {
                const response = await fetch("/api/tts/voices");

                if (!response.ok) {
                    throw new Error("No se pudieron cargar las voces.");
                }

                const data = await response.json();

                setVoices(data);
            } catch (error) {
                console.error("[TTS] Error cargando voces:", error);

                errorToast({
                    title: "No se pudieron cargar las voces",
                    message: error instanceof Error ? error.message : "La petición de TTS ha fallado."
                });
            } finally {
                setLoading(false);
            }
        }

        void load();
    }, []);

    return {
        voices,

        loading
    };
}
