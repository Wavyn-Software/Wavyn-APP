// src/shared/models/AlertSettingsParser.ts

import type { Platform } from "@/shared/platform/Platform";

import { getAlertSettings, getAlertVariant } from "./AlertSettingsStorage";
import { serializeAlertVisualSettings } from "./AlertVisualSettings";

export interface ParsedAlertSettings {
    title: string;

    subtitle: string;

    image: string | null;

    sound: string | null;

    visual: string | null;
}

export function parseAlertSettings(
    platform: Platform,
    alertType: string,
    settings: Record<string, string>,
    variantId = "default"
): ParsedAlertSettings {
    const alertSettings = getAlertSettings(platform, alertType, settings);

    const variant = getAlertVariant(alertSettings, variantId);

    return {
        title: variant.title,

        subtitle: variant.subtitle,

        image: variant.image,

        sound: variant.sound,

        visual: serializeAlertVisualSettings(variant.visual)
    };
}
