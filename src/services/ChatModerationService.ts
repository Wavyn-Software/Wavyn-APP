// src/services/ChatModerationService.ts

import type { AutoModMessage } from "@/shared/models/AutoModMessage";
import { PLATFORM_LABELS, Platform } from "@/shared/platform/Platform";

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

    const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request)
    });

    if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;

        throw new Error(data?.error ?? `No se pudo completar la acción en ${PLATFORM_LABELS[platform]}.`);
    }
}
