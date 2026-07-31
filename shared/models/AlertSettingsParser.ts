// src/shared/models/AlertSettingsParser.ts

import { getAlertSettings, getAlertVariant } from "./AlertSettingsStorage";
import { serializeAlertVisualSettings } from "./AlertVisualSettings";

export interface ParsedAlertSettings {
    title: string;

    message: string;

    image: string | null;

    sound: string | null;

    visual: string | null;
}

export function parseAlertSettings(
    alertType: string,
    settings: Record<string, string>,
    variantId = "default"
): ParsedAlertSettings {
    const alertSettings = getAlertSettings(alertType, settings);

    const variant = getAlertVariant(alertSettings, variantId);

    return {
        title: variant.title,
        message: variant.message,
        image: variant.image,
        sound: variant.sound,
        visual: serializeAlertVisualSettings(variant.visual)
    };
}
