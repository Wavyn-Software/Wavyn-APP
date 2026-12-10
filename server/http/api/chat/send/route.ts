// server/http/api/chat/send/route.ts

import { type NextRequest, NextResponse } from "@/server/http/next";

import KickModerationService from "@/server/modules/kick/services/KickModerationService";
import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";

import type { SendResult } from "@/services/ChatSendService";

import { Platform } from "@/shared/platform/Platform";

type SendRequest = {
    platforms?: Platform[];
    text?: string;
};

/** Plataformas a las que se puede escribir un mensaje nuevo desde el panel. */
const SENDERS: Partial<Record<Platform, (text: string) => Promise<unknown>>> = {
    [Platform.Twitch]: text => TwitchModerationService.sendMessage(text),
    [Platform.Kick]: text => KickModerationService.sendMessage(text)
};

function badRequest(message: string) {
    return NextResponse.json({ success: false, error: message }, { status: 400 });
}

/**
 * Envía un mismo mensaje a los chats seleccionados con la cuenta conectada
 * de cada plataforma. Devuelve el resultado de cada una por separado.
 */
export async function POST(request: NextRequest) {
    let body: SendRequest;

    try {
        body = (await request.json()) as SendRequest;
    } catch {
        return badRequest("El cuerpo de la petición no es JSON válido.");
    }

    // Sin saltos de línea: el chat los ignora o los rechaza.
    const text = body.text?.replace(/[\r\n]+/g, " ").trim();

    if (!text) {
        return badRequest("El mensaje no puede estar vacío.");
    }

    const platforms = [...new Set(body.platforms ?? [])].filter(platform => SENDERS[platform]);

    if (platforms.length === 0) {
        return badRequest("Selecciona al menos un chat (Twitch o Kick).");
    }

    const settled = await Promise.allSettled(platforms.map(platform => SENDERS[platform]!(text)));

    const results: SendResult[] = settled.map((result, index) => {
        if (result.status === "fulfilled") {
            return { platform: platforms[index], success: true };
        }

        console.error(`[Chat Send API] Error enviando a ${platforms[index]}:`, result.reason);

        return {
            platform: platforms[index],
            success: false,
            error: result.reason instanceof Error ? result.reason.message : "No se pudo enviar el mensaje."
        };
    });

    const anySent = results.some(result => result.success);

    return NextResponse.json(
        {
            success: anySent,
            results,
            ...(anySent ? {} : { error: results.map(result => result.error).join(" ") })
        },
        { status: anySent ? 200 : 500 }
    );
}
