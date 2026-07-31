// shared/models/AlertSettingsVariant.ts

import type { AlertVisualSettings } from "./AlertVisualSettings";

export interface AlertSettingsVariant {
    id: string;

    threshold: number;

    title: string;
    message: string;

    image: string | null;
    sound: string | null;

    visual: AlertVisualSettings;
}
