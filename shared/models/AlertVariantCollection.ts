// shared/models/AlertVariantCollection.ts

import type { AlertSettingsVariant } from "./AlertSettingsVariant";

export interface AlertVariantCollection {
    default: AlertSettingsVariant;

    variants: AlertSettingsVariant[];
}
