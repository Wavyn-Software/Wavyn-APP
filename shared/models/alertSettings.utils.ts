// shared/models/alertSettings.utils.ts

import { randomUUID } from "node:crypto";

import type { AlertSettingsData } from "./AlertSettings";
import type { AlertSettingsVariant } from "./AlertSettingsVariant";
import { DEFAULT_ALERT_VISUAL_SETTINGS } from "./AlertVisualSettings";
import { DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "./CustomOverlaySettings";

export function createAlertVariant(threshold = 0): AlertSettingsVariant {
    return {
        id: randomUUID(),

        threshold,

        title: "",
        subtitle: "",

        image: null,
        sound: null,

        tts: {
            enabled: false,

            voice: undefined
        },

        visual: structuredClone(DEFAULT_ALERT_VISUAL_SETTINGS),

        custom: structuredClone(DEFAULT_CUSTOM_OVERLAY_SETTINGS)
    };
}

export function createDefaultAlertSettings(): AlertSettingsData {
    return {
        default: {
            ...createAlertVariant(0),
            id: "default"
        },
        variants: []
    };
}

export function sortAlertVariants(variants: AlertSettingsVariant[]): AlertSettingsVariant[] {
    return [...variants].sort((a, b) => a.threshold - b.threshold);
}

export function addAlertVariant(settings: AlertSettingsData, threshold: number): AlertSettingsData {
    return {
        ...settings,
        variants: sortAlertVariants([...settings.variants, createAlertVariant(threshold)])
    };
}

export function removeAlertVariant(settings: AlertSettingsData, id: string): AlertSettingsData {
    return {
        ...settings,
        variants: settings.variants.filter(variant => variant.id !== id)
    };
}

export function updateAlertVariant(settings: AlertSettingsData, variant: AlertSettingsVariant): AlertSettingsData {
    return {
        ...settings,
        variants: sortAlertVariants(settings.variants.map(item => (item.id === variant.id ? variant : item)))
    };
}
