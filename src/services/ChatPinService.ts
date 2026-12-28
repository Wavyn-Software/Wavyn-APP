// src/services/ChatPinService.ts

import { Platform } from "@wavyn/core/shared/Platform";
import { apiRequest } from "@wavyn/core/lib/api";
import type { PinnedMessage } from "@wavyn/core/lib/chat/pin";

import { t } from "@wavyn/core/i18n";

/**
 * Fijar mensajes del chat. Solo Twitch lo permite por API: Kick no tiene
 * endpoint público para fijar y la API de YouTube tampoco.
 */
const ENDPOINT = "/api/twitch/pin";

function request<T>(method: "GET" | "POST" | "PUT" | "DELETE", body?: object): Promise<T> {
    return apiRequest<T>(ENDPOINT, { method, body, fallbackError: t("app.chatPinService.theActionCouldNotBeCompleted") });
}

export async function getPinnedMessage(): Promise<PinnedMessage | null> {
    return (await request<{ pinned: PinnedMessage | null }>("GET")).pinned;
}

/** Fija un mensaje existente del chat. */
export async function pinMessage(messageId: string, durationSeconds: number | null) {
    await request("PUT", { messageId, durationSeconds: durationSeconds ?? undefined });
}

/** Envía un mensaje nuevo al chat y lo fija. */
export async function sendPinnedMessage(text: string, durationSeconds: number | null) {
    await request("POST", { text, durationSeconds: durationSeconds ?? undefined });
}

export async function unpinMessage(messageId: string) {
    await request("DELETE", { messageId });
}
