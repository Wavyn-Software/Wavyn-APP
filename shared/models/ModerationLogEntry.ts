// shared/models/ModerationLogEntry.ts

import type { ModerationCategory } from "@wavyn/core/shared/ModerationLog";
import type { Platform } from "@wavyn/core/shared/Platform";

/** Una acción del historial de moderación del canal (desktop/src/server/viewer.rs). */
export interface ModerationLogEntry {
    id: string;
    platform: Platform;
    /** Como las nombra Twitch: ban, timeout, delete, slow, emoteonlyoff, shield... */
    action: string;
    /** Vacío en lo que afecta a todo el chat (sus modos, el modo escudo). */
    userId: string;
    userName?: string;
    moderator?: string;
    /** La duración del timeout, la espera del modo lento o el tiempo de seguidor. */
    seconds?: number;
    /** El motivo o el mensaje borrado. */
    detail?: string;
    /** Milisegundos. */
    at: number;
}

/** Los grupos de acciones por los que se filtra el historial (las categorías de Wavyn-Core), o todas. */
export type ModerationLogKind = "all" | Exclude<ModerationCategory, "rewards">;

export interface ModerationLogPage {
    items: ModerationLogEntry[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}
