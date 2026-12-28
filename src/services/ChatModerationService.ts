// src/services/ChatModerationService.ts

import type { ModerationRequest as CoreModerationRequest } from "@wavyn/core/components/MultiChat/useMultiChatActions";
import type { AutoModMessage } from "@wavyn/core/shared/AutoModMessage";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";
import { apiRequest } from "@wavyn/core/lib/api";
import type { ModerationAction } from "@wavyn/core/lib/chat/moderation";

import { t } from "@wavyn/core/i18n";

const ENDPOINTS: Partial<Record<Platform, string>> = {
    [Platform.Twitch]: "/api/twitch/moderation",
    [Platform.Kick]: "/api/kick/moderation",
    [Platform.YouTube]: "/api/youtube/moderation"
};

type ModerationRequest =
    CoreModerationRequest | { action: "automod"; messageId: string; decision: "ALLOW" | "DENY"; heldMessage: AutoModMessage };

/**
 * Envía una acción de moderación a la API de la plataforma.
 * Lanza un error con el mensaje del servidor si falla.
 */
export async function moderate(platform: Platform, request: ModerationRequest): Promise<void> {
    const endpoint = ENDPOINTS[platform];

    if (!endpoint) {
        throw new Error(t("app.chatModerationService.moderationIsNotAvailableOn", { platform }));
    }

    await apiRequest(endpoint, {
        method: "POST",
        body: request,
        fallbackError: t("app.chatModerationService.theActionCouldNotBeCompleted", { value: PLATFORM_LABELS[platform] })
    });
}
