// src/app/api/tts/voices/route.ts

import { NextResponse } from "next/server";

import TtsApi from "@/server/modules/tts/services/TtsApi";

export async function GET() {
    try {
        const voices = await TtsApi.getVoices();

        return NextResponse.json(voices);
    } catch (error) {
        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : "No se pudieron obtener las voces TTS."
            },
            {
                status: 500
            }
        );
    }
}
