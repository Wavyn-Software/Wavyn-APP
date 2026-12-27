// src/services/ChatSendService.ts

import { apiRequest } from "@wavyn/core/lib/api";
import type { SendPlatform, SendResult } from "@wavyn/core/lib/chat/send";

/** Envía un mensaje nuevo al chat con la cuenta conectada de cada plataforma. */
export async function sendChatMessage(platforms: SendPlatform[], text: string): Promise<SendResult[]> {
    const response = await apiRequest<{ results: SendResult[] }>("/api/chat/send", {
        method: "POST",
        body: { platforms, text },
        fallbackError: "No se pudo enviar el mensaje."
    });

    return response.results;
}
