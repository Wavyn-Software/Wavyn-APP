// src/services/ChatReplyService.ts

import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";
import { Platform } from "@wavyn/core/shared/Platform";
import { apiRequest } from "@wavyn/core/lib/api";

import { t } from "@wavyn/core/i18n";

/**
 * Responder a mensajes del chat con la cuenta conectada de cada plataforma. Twitch y Kick tienen respuestas reales;
 * YouTube no, así que se envía un mensaje que menciona al autor (@nombre).
 */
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
        fallbackError: t("app.chatReplyService.couldntSendTheReply")
    });
}
