// shared/models/StreamInfo.ts

import type { Platform } from "@wavyn/core/shared/Platform";
import type { StreamCategory } from "@wavyn/core/shared/StreamCategory";

export type { StreamCategory };

/** Lo que se sabe del directo en una plataforma (GET /api/stream-info). */
export interface PlatformStreamInfo {
    /** Con la cuenta conectada en Wavyn. */
    connected: boolean;
    /** Su página para cambiar lo que Wavyn no puede. */
    link: string;
    /** Le faltan a la cuenta los permisos para cambiarlo. */
    needsReconnect?: boolean;
    title?: string | null;
    category?: StreamCategory | null;
    /** Las etiquetas (Twitch y Kick); null si la plataforma no dice cuáles tiene. */
    tags?: string[] | null;
    /** Solo YouTube: si hay un directo en emisión o programado, cuyo título se cambia. */
    live?: boolean;
    /** Por qué no se ha podido leer. */
    error?: string;
}

export type StreamInfo = Record<Platform, PlatformStreamInfo>;

/** PUT /api/stream-info: `true` o el error de cada plataforma que se ha cambiado. */
export interface StreamInfoResults {
    results: Partial<Record<Platform, true | { error: string }>>;
}
