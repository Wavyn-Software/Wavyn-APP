// shared/models/TtsSettings.ts

import type { TikTokVoice } from "@/shared/models/TtsVoice";

/** Quién puede usar el comando del chat; quien emite, siempre. Lo comprueba el servidor (desktop/src/server/tts.rs). */
export const TTS_PERMISSIONS = ["everyone", "everyone-except", "vips", "vips-mods", "mods", "only", "nobody"] as const;

export type TtsPermission = (typeof TTS_PERMISSIONS)[number];

/** El texto a voz del chat (!tts) y del Multi Chat (/say). */
export interface TtsSettings {
    enabled: boolean;

    voice: TikTokVoice;

    /** De 0 a 1. */
    volume: number;

    /** Lee antes quién lo envía: «Pepe dice: hola». */
    sayAuthor: boolean;

    /** Con su «!». Solo «!»: sin comando. */
    command: string;

    permission: TtsPermission;

    /** Los que no pueden, con «todos menos». De cualquier plataforma. */
    excluded: string[];

    /** Los únicos que pueden, con «nadie excepto». */
    allowed: string[];
}

export const DEFAULT_TTS_SETTINGS: TtsSettings = {
    enabled: true,
    voice: "es_002",
    volume: 1,
    sayAuthor: false,
    command: "!tts",
    permission: "vips-mods",
    excluded: [],
    allowed: []
};

/** Un comando sin espacios y con un solo «!» delante. */
export const toCommand = (text: string) => `!${text.replace(/[!\s]/g, "").toLowerCase()}`;
