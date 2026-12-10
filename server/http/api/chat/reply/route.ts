// server/http/api/chat/reply/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import KickModerationService from "@/server/modules/kick/services/KickModerationService";
import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";
import YouTubeChatDeletionService from "@/server/modules/youtube/services/YouTubeChatDeletionService";

import { Platform } from "@/shared/platform/Platform";

type ReplyRequest = {
    platform?: Platform;
    /** Mensaje al que se responde. */
    messageId?: string;
    /** Nombre del autor (YouTube no tiene respuestas: se le menciona). */
    authorName?: string;
    /** Chat en directo de YouTube del mensaje. */
    liveChatId?: string;
    text?: string;
};

function badRequest(message: string) {
    return NextResponse.json({ success: false, error: message }, { status: 400 });
}

/**
 * Responde a un mensaje del chat con la cuenta conectada de su plataforma.
 */
export async function POST(request: NextRequest) {
    let body: ReplyRequest;

    try {
        body = (await request.json()) as ReplyRequest;
    } catch {
        return badRequest("El cuerpo de la petición no es JSON válido.");
    }

    const { platform, messageId, authorName, liveChatId, text } = body;

    if (!text?.trim()) {
        return badRequest("La respuesta no puede estar vacía.");
    }

    if (!messageId?.trim()) {
        return badRequest("El identificador del mensaje es obligatorio.");
    }

    try {
        switch (platform) {
            case Platform.Twitch:
                await TwitchModerationService.sendMessage(text, messageId);
                break;

            case Platform.Kick:
                await KickModerationService.sendMessage(text, messageId);
                break;

            case Platform.YouTube:
                await YouTubeChatDeletionService.sendMessage(authorName ? `@${authorName} ${text.trim()}` : text, liveChatId);
                break;

            default:
                return badRequest("La plataforma no es válida.");
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[Chat Reply API] Error:", error);

        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : "No se pudo enviar la respuesta." },
            { status: 500 }
        );
    }
}
