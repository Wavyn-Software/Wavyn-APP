// src/hooks/useTtsVoices.ts

"use client";

import { useEffect, useState } from "react";

export interface TtsVoice {
    id: string;

    name: string;

    language: string;

    quality: string;
}

export default function useTtsVoices() {
    const [voices, setVoices] = useState<TtsVoice[]>([]);

    const [loading, setLoading] = useState(true);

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
