// src/services/TtsService.ts

import type { TtsVoice } from "@/shared/models/TtsVoice";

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
