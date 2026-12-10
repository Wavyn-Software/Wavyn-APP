// server/http/api/tts/voices/route.ts

import { NextResponse } from "@/server/http/next";

import TtsService from "@/server/modules/tts/services/TtsService";

export async function GET() {
    try {
        const voices = await TtsService.getVoices();

        return NextResponse.json(voices);
    } catch (error) {
        console.error("[TTS] Error obteniendo voces:", error);

        return NextResponse.json(
            {
                error: "No se pudieron obtener las voces."
            },
            {
                status: 500
            }
        );
    }
}
