// src/lib/chat/moderationLog.ts

import { isModerationLogAction, type ModerationEntry } from "@wavyn/core/shared/ModerationLog";

import { t } from "@wavyn/core/i18n";
import type { ModerationLogEntry } from "@/shared/models/ModerationLogEntry";

/** Una acción del historial de la app como las de Wavyn-Core; ninguna si es de un tipo que no se conoce. */
export function toModerationEntry(entry: ModerationLogEntry): ModerationEntry[] {
    if (!isModerationLogAction(entry.action)) return [];

    return [
        {
            id: entry.id,
            platform: entry.platform,
            action: entry.action,
            at: entry.at,
            moderator: entry.moderator,
            // Lo que no es de un usuario (los modos, el modo escudo, vaciar el chat) es de todo el chat.
            targetId: entry.userId || undefined,
            target: entry.userId ? entry.userName || t("app.moderationLog.unknownUser") : undefined,
            seconds: entry.seconds,
            detail: entry.detail
        }
    ];
}
