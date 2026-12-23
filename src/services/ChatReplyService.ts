// src/services/ChatReplyService.ts

import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";
import { Platform } from "@wavyn/core/shared/Platform";
import { apiRequest } from "@wavyn/core/lib/api";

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
    await apiRequest("/api/chat/reply", {
        method: "POST",
        body: {
            platform: message.platform,
            messageId: message.id,
            authorName: message.user.displayName,
            liveChatId: message.liveChatId,
            text
        },
        fallbackError: "No se pudo enviar la respuesta."
    });
}
