// shared/models/AlertSettingsVariant.ts

import type { AlertTtsSettings } from "./AlertTtsSettings";
import type { AlertVisualSettings } from "./AlertVisualSettings";

export interface AlertSettingsVariant {
    id: string;

    threshold: number;

    title: string;
    subtitle: string;

    image: string | null;
    sound: string | null;

    tts?: AlertTtsSettings;

    visual: AlertVisualSettings;
}
