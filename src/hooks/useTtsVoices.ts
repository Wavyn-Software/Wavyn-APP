// src/hooks/useTtsVoices.ts

import { useEffect, useState } from "react";

import { useToast } from "@wavyn/core/toast/ToastContext";

import { t } from "@wavyn/core/i18n";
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
                    throw new Error(t("app.ttsVoices.couldntLoadTheVoices"));
                }

                const data = await response.json();

                setVoices(data);
            } catch (error) {
                console.error("[TTS] Error cargando voces:", error);

                errorToast({
                    title: t("app.ttsVoices.couldntLoadTheVoices2"),
                    message: error instanceof Error ? error.message : t("app.alertSettingsPanel.theTTSRequestFailed")
                });
            } finally {
                setLoading(false);
            }
        }

        void load();
    }, [errorToast]);

    return {
        voices,

        loading
    };
}
