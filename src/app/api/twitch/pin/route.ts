// src/app/api/twitch/pin/route.ts

import { type NextRequest, NextResponse } from "next/server";

import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";

type PinRequest = {
    /** Mensaje existente del chat (fijar o desfijar). */
    messageId?: string;
    /** Texto de un mensaje nuevo que se envía al chat y se fija. */
    text?: string;
    /** Sin duración: hasta que acabe el directo. */
    durationSeconds?: number;
};

function badRequest(message: string) {
    return NextResponse.json({ success: false, error: message }, { status: 400 });
}

function failure(error: unknown, fallback: string) {
    console.error("[Twitch Pin API] Error:", error);

    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : fallback }, { status: 500 });
}

async function readBody(request: NextRequest): Promise<PinRequest | null> {
    try {
        return (await request.json()) as PinRequest;
    } catch {
        return null;
    }
}

/** Mensaje fijado actualmente (o null). */
export async function GET() {
    try {
        return NextResponse.json({ success: true, pinned: await TwitchModerationService.getPinnedMessage() });
    } catch (error) {
        return failure(error, "No se pudo obtener el mensaje fijado.");
    }
}

/** Fija un mensaje existente del chat. */
export async function PUT(request: NextRequest) {
    const body = await readBody(request);

    if (!body?.messageId?.trim()) {
        return badRequest("El identificador del mensaje es obligatorio.");
    }

    try {
        await TwitchModerationService.pinMessage(body.messageId, body.durationSeconds);

        return NextResponse.json({ success: true });
    } catch (error) {
        return failure(error, "No se pudo fijar el mensaje.");
    }
}

/** Envía un mensaje nuevo al chat y lo fija. */
export async function POST(request: NextRequest) {
    const body = await readBody(request);

    if (!body?.text?.trim()) {
        return badRequest("El mensaje no puede estar vacío.");
    }

    try {
        await TwitchModerationService.sendPinnedMessage(body.text, body.durationSeconds);

        return NextResponse.json({ success: true });
    } catch (error) {
        return failure(error, "No se pudo enviar y fijar el mensaje.");
    }
}

/** Desfija el mensaje fijado. */
export async function DELETE(request: NextRequest) {
    const body = await readBody(request);

    if (!body?.messageId?.trim()) {
        return badRequest("El identificador del mensaje es obligatorio.");
    }

    try {
        await TwitchModerationService.unpinMessage(body.messageId);

        return NextResponse.json({ success: true });
    } catch (error) {
        return failure(error, "No se pudo desfijar el mensaje.");
    }
}
