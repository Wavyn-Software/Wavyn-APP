// src/app/api/tts/route.ts

import TtsService, { type TikTokVoice } from "@/server/modules/tts/services/TtsService";
import { TIKTOK_VOICES } from "@/shared/models/TtsVoice";

export async function POST(request: Request) {
    try {
        const { text, voice } = await request.json();

        if (typeof text !== "string" || !text.trim()) {
            return Response.json(
                {
                    error: "El texto es obligatorio."
                },
                {
                    status: 400
                }
            );
        }

        if (typeof voice !== "string" || !voice.trim()) {
            return Response.json(
                {
                    error: "La voz es obligatoria."
                },
                {
                    status: 400
                }
            );
        }

        const selectedVoice = voice.trim();

        const isValidVoice = TIKTOK_VOICES.some(tiktokVoice => tiktokVoice.id === selectedVoice);

        if (!isValidVoice) {
            return Response.json(
                {
                    error: "La voz seleccionada no es válida."
                },
                {
                    status: 400
                }
            );
        }

        const audio = await TtsService.synthesize(text.trim(), selectedVoice as TikTokVoice);

        return new Response(audio, {
            headers: {
                "Content-Type": "audio/mpeg",

                "Cache-Control": "no-store"
            }
        });
    } catch (error) {
        console.error("[TTS] Error generando audio:", error);

        return Response.json(
            {
                error: error instanceof Error ? error.message : "No se pudo generar el audio."
            },
            {
                status: 500
            }
        );
    }
}
