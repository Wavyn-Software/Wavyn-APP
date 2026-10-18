// shared/models/AlertSettingsVariant.ts

import type { AlertTtsSettings } from "./AlertTtsSettings";
import type { AlertVisualSettings } from "./AlertVisualSettings";
import type { CustomOverlaySettings } from "./CustomOverlaySettings";

export interface AlertSettingsVariant {
    id: string;

    threshold: number;

    conditions?: Record<string, string>;

    title: string;
    subtitle: string;

    image: string | null;
    sound: string | null;

    tts?: AlertTtsSettings;

    visual: AlertVisualSettings;

    custom: CustomOverlaySettings;
}
