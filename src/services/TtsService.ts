// src/services/TtsService.ts

import type { TtsVoice } from "@/server/modules/tts/services/TtsApi";

class TtsService {
    async getVoices(): Promise<TtsVoice[]> {
        const response = await fetch("/api/tts/voices");

        if (!response.ok) {
            const data = await response.json().catch(() => null);

            throw new Error(data?.error ?? "No se pudieron obtener las voces TTS.");
        }

        return response.json() as Promise<TtsVoice[]>;
    }
}

export default new TtsService();
