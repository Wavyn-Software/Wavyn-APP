// src/services/ChatReplyService.ts

import type { ChatMessage } from "@/shared/models/ChatMessage";
import { Platform } from "@/shared/platform/Platform";

/**
 * Responder a mensajes del chat con la cuenta conectada de cada plataforma.
 * Twitch y Kick tienen respuestas reales; YouTube no, así que se envía un
 * mensaje que menciona al autor (@nombre).
 */
const MAX_LENGTH: Record<Platform, number> = {
    [Platform.Twitch]: 500,
    [Platform.Kick]: 500,
    // YouTube limita a 200 caracteres, incluida la mención "@autor ".
    [Platform.YouTube]: 200
};

export function getReplyMaxLength(message: ChatMessage) {
    const max = MAX_LENGTH[message.platform];

    return message.platform === Platform.YouTube ? max - message.user.displayName.length - 2 : max;
}

export async function replyToMessage(message: ChatMessage, text: string) {
    const response = await fetch("/api/chat/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            platform: message.platform,
            messageId: message.id,
            authorName: message.user.displayName,
            liveChatId: message.liveChatId,
            text
        })
    });

    if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;

        throw new Error(data?.error ?? "No se pudo enviar la respuesta.");
    }
}
