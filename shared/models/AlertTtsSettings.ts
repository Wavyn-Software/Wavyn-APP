// shared/models/AlertTtsSettings.ts

import type { TikTokVoice } from "@/shared/models/TtsVoice";

export interface AlertTtsSettings {
    enabled: boolean;

    voice?: TikTokVoice;
}
