// server/modules/tts/services/TtsService.ts

import { TIKTOK_VOICES, type TtsVoice } from "@/shared/models/TtsVoice";

export type TikTokVoice = (typeof TIKTOK_VOICES)[number]["id"];

interface TikTokTtsResponse {
    success: boolean;

    data?: string;

    error?: string;
}

class TtsService {
    async getVoices(): Promise<readonly TtsVoice[]> {
        return TIKTOK_VOICES;
    }

    async synthesize(text: string, voice: TikTokVoice): Promise<Blob> {
        console.log("[TTS] Generando:", {
            text,
            voice
        });

        const response = await fetch("https://tiktok-tts.weilnet.workers.dev/api/generation", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                text,
                voice
            })
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        const result = (await response.json()) as TikTokTtsResponse;

        if (!result.success || !result.data) {
            throw new Error(result.error ?? "TikTok no devolvió ningún audio.");
        }

        const binary = Uint8Array.from(atob(result.data), character => character.charCodeAt(0));

        return new Blob([binary], {
            type: "audio/mpeg"
        });
    }
}

export default new TtsService();
