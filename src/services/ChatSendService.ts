// src/services/ChatSendService.ts

import { apiRequest } from "@wavyn/core/lib/api";
import type { SendPlatform, SendResult } from "@wavyn/core/lib/chat/send";

import { t } from "@wavyn/core/i18n";

/** Envía un mensaje nuevo al chat con la cuenta conectada de cada plataforma. */
export async function sendChatMessage(platforms: SendPlatform[], text: string): Promise<SendResult[]> {
    const response = await apiRequest<{ results: SendResult[] }>("/api/chat/send", {
        method: "POST",
        body: { platforms, text },
        fallbackError: t("app.chatSendService.couldntSendTheMessage")
    });

    return response.results;
}
