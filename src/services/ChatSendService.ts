// src/services/ChatSendService.ts

import { Platform } from "@wavyn/core/shared/Platform";
import { apiRequest } from "@wavyn/core/lib/api";

/**
 * Enviar mensajes nuevos al chat con la cuenta conectada de cada plataforma.
 * Solo Twitch y Kick: YouTube necesita un chat en directo activo.
 */
export const SEND_PLATFORMS = [Platform.Twitch, Platform.Kick] as const;

export type SendPlatform = (typeof SEND_PLATFORMS)[number];

/** Límite de caracteres de Twitch y Kick. */
export const SEND_MAX_LENGTH = 500;

export type SendResult = {
    platform: Platform;
    success: boolean;
    error?: string;
};

export async function sendChatMessage(platforms: SendPlatform[], text: string): Promise<SendResult[]> {
    const response = await apiRequest<{ results: SendResult[] }>("/api/chat/send", {
        method: "POST",
        body: { platforms, text },
        fallbackError: "No se pudo enviar el mensaje."
    });

    return response.results;
}
