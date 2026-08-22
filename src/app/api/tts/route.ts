// src/app/api/tts/route.ts

import { NextResponse } from "next/server";

import TtsApi from "@/server/modules/tts/services/TtsApi";

interface TtsRequest {
    text?: string;

    voice?: string;
}

export async function POST(request: Request) {
    try {
        const body = (await request.json()) as TtsRequest;

        const text = body.text?.trim();

        const voice = body.voice?.trim();

        if (!text) {
            return NextResponse.json(
                {
                    error: "El texto es obligatorio."
                },
                {
                    status: 400
                }
            );
        }

        if (!voice) {
            return NextResponse.json(
                {
                    error: "La voz es obligatoria."
                },
                {
                    status: 400
                }
            );
        }

        const audio = await TtsApi.generate(text, voice);

        return new Response(audio, {
            status: 200,

            headers: {
                "Content-Type": "audio/mpeg",

                "Content-Length": audio.byteLength.toString(),

                "Cache-Control": "no-store"
            }
        });
    } catch (error) {
        console.error("Error generando TTS:", error);

        return NextResponse.json(
            {
                error: "No se pudo generar el audio TTS."
            },
            {
                status: 500
            }
        );
    }
}
