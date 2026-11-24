// shared/models/AlertTtsSettings.ts

import type { TikTokVoice } from "@/shared/models/TtsVoice";

export interface AlertTtsSettings {
    enabled: boolean;

    voice?: TikTokVoice;

    /** Volumen del texto a voz, de 0 a 1. Sin definir: 1 (100 %). */
    volume?: number;
}
