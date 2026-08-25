// src/app/api/tts/route.ts

import { NextResponse } from "next/server";

import TtsService from "@/server/modules/tts/services/TtsService";

export async function POST(request: Request) {
    try {
        const { text, voice } = await request.json();

        console.log("[TTS] Solicitud recibida:", {
            text,
            voice
        });

        if (typeof text !== "string" || !text.trim()) {
            return NextResponse.json(
                {
                    error: "El texto es obligatorio."
                },
                {
                    status: 400
                }
            );
        }

        if (typeof voice !== "string" || !voice.trim()) {
            return NextResponse.json(
                {
                    error: "La voz es obligatoria."
                },
                {
                    status: 400
                }
            );
        }

        const audio = await TtsService.synthesize(text.trim(), voice);

        return new Response(audio, {
            headers: {
                "Content-Type": "audio/wav",
                "Cache-Control": "no-store"
            }
        });
    } catch (error) {
        console.error("[TTS] Error completo generando audio:", error);

        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : String(error)
            },
            {
                status: 500
            }
        );
    }
}
