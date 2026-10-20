// src/shared/models/AlertSettingsParser.ts

import type { Platform } from "@/shared/platform/Platform";

import { getAlertSettings, getAlertVariant } from "./AlertSettingsStorage";
import { serializeAlertVisualSettings } from "./AlertVisualSettings";
import { parseCustomOverlaySettings } from "./CustomOverlaySettings";

import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertTtsSettings } from "./AlertTtsSettings";

export interface ParsedAlertSettings {
    title: string;

    subtitle: string;

    image: string | null;

    sound: string | null;

    tts?: AlertTtsSettings;

    visual: string | null;

    custom: string;
}

export function parseAlertSettings(
    platform: Platform,
    alertType: StreamElementsEventType,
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

        tts: variant.tts,

        visual: serializeAlertVisualSettings(variant.visual),

        custom: JSON.stringify(parseCustomOverlaySettings(variant.custom))
    };
}
