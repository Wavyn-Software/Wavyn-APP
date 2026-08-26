// shared/models/AlertTtsSettings.ts

import type { TikTokVoice } from "@/server/modules/tts/services/TtsService";

export interface AlertTtsSettings {
    enabled: boolean;

    voice?: TikTokVoice;
}
