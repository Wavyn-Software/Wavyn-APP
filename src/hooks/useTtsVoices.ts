"use client";

import { useEffect, useState } from "react";

import TtsService from "@/services/TtsService";

import type { TtsVoice } from "@/server/modules/tts/services/TtsApi";

export default function useTtsVoices() {
    const [voices, setVoices] = useState<TtsVoice[]>([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function loadVoices() {
            try {
                setLoading(true);

                setError(null);

                const result = await TtsService.getVoices();

                setVoices(result);
            } catch (error) {
                setError(error instanceof Error ? error.message : "No se pudieron cargar las voces.");
            } finally {
                setLoading(false);
            }
        }

        void loadVoices();
    }, []);

    return {
        voices,

        loading,

        error
    };
}
