// src/shared/models/AlertSettings.ts

import type { AlertSettingsVariant } from "./AlertSettingsVariant";

export interface AlertSettingsData {
    default: AlertSettingsVariant;

    variants: AlertSettingsVariant[];
}
