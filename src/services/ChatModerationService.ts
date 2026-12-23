// src/services/ChatModerationService.ts

import type { AutoModMessage } from "@wavyn/core/shared/AutoModMessage";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";
import { apiRequest } from "@wavyn/core/lib/api";

export type ModerationAction = "ban" | "timeout" | "warn" | "deleteMessage";

const ENDPOINTS: Partial<Record<Platform, string>> = {
    [Platform.Twitch]: "/api/twitch/moderation",
    [Platform.Kick]: "/api/kick/moderation",
    [Platform.YouTube]: "/api/youtube/moderation"
};

/**
 * Acciones de moderación disponibles en cada plataforma.
 */
const CAPABILITIES: Partial<Record<Platform, readonly ModerationAction[]>> = {
    [Platform.Twitch]: ["ban", "timeout", "warn", "deleteMessage"],
    [Platform.Kick]: ["ban", "timeout", "deleteMessage"],
    [Platform.YouTube]: ["deleteMessage"]
};

type ModerationRequest =
    | { action: "ban"; userId: string; reason?: string }
    | { action: "timeout"; userId: string; duration: number; reason?: string }
    | { action: "warn"; userId: string; reason: string }
    | { action: "deleteMessage"; messageId: string }
    | { action: "automod"; messageId: string; decision: "ALLOW" | "DENY"; heldMessage: AutoModMessage };

export function canModerate(platform: Platform, action: ModerationAction) {
    return CAPABILITIES[platform]?.includes(action) ?? false;
}

/**
 * Envía una acción de moderación a la API de la plataforma.
 * Lanza un error con el mensaje del servidor si falla.
 */
export async function moderate(platform: Platform, request: ModerationRequest): Promise<void> {
    const endpoint = ENDPOINTS[platform];

    if (!endpoint) {
        throw new Error(`La moderación no está disponible en ${platform}.`);
    }

    await apiRequest(endpoint, {
        method: "POST",
        body: request,
        fallbackError: `No se pudo completar la acción en ${PLATFORM_LABELS[platform]}.`
    });
}
