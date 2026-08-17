// shared/models/AlertSettingsStorage.ts

import type { Platform } from "@/shared/platform/Platform";
import type { AlertSettingsData } from "./AlertSettings";
import type { AlertSettingsVariant } from "./AlertSettingsVariant";
import { DEFAULT_ALERT_VISUAL_SETTINGS, parseAlertVisualSettings, serializeAlertVisualSettings } from "./AlertVisualSettings";

function getAlertKey(platform: Platform, alertType: string) {
    return `streamelements.${platform}.${alertType}`;
}

function createDefaultVariant(platform: Platform, alertType: string, settings: Record<string, string>): AlertSettingsVariant {
    const key = getAlertKey(platform, alertType);

    return {
        id: "default",

        threshold: 0,

        title: settings[`${key}.title`] ?? "",

        subtitle: settings[`${key}.subtitle`] ?? "",

        image: settings[`${key}.image`] ?? null,

        sound: settings[`${key}.sound`] ?? null,

        visual: parseAlertVisualSettings(settings[`${key}.visual`] ?? serializeAlertVisualSettings(DEFAULT_ALERT_VISUAL_SETTINGS))
    };
}

export function getAlertSettings(platform: Platform, alertType: string, settings: Record<string, string>): AlertSettingsData {
    const key = getAlertKey(platform, alertType);

    const value = settings[`${key}.data`];

    if (!value) {
        return {
            default: createDefaultVariant(platform, alertType, settings),

            variants: []
        };
    }

    try {
        return JSON.parse(value) as AlertSettingsData;
    } catch {
        return {
            default: createDefaultVariant(platform, alertType, settings),

            variants: []
        };
    }
}

export function saveAlertSettings(
    platform: Platform,
    alertType: string,
    settings: Record<string, string>,
    value: AlertSettingsData
): Record<string, string> {
    const key = getAlertKey(platform, alertType);

    return {
        ...settings,

        [`${key}.data`]: JSON.stringify(value)
    };
}

export function getAlertVariant(settings: AlertSettingsData, id: string): AlertSettingsVariant {
    if (id === "default") {
        return settings.default;
    }

    return settings.variants.find(variant => variant.id === id) ?? settings.default;
}

export function updateAlertVariant(settings: AlertSettingsData, variant: AlertSettingsVariant): AlertSettingsData {
    if (variant.id === "default") {
        return {
            ...settings,

            default: variant
        };
    }

    return {
        ...settings,

        variants: settings.variants.map(current => (current.id === variant.id ? variant : current))
    };
}

export function createAlertVariant(settings: AlertSettingsData, id: string): AlertSettingsData {
    return {
        ...settings,

        variants: [
            ...settings.variants,
            {
                ...settings.default,
                id
            }
        ]
    };
}

export function duplicateAlertVariant(settings: AlertSettingsData, sourceId: string, id: string): AlertSettingsData {
    const source = getAlertVariant(settings, sourceId);

    return {
        ...settings,

        variants: [
            ...settings.variants,
            {
                ...source,
                id
            }
        ]
    };
}

export function removeAlertVariant(settings: AlertSettingsData, id: string): AlertSettingsData {
    if (id === "default") {
        return settings;
    }

    return {
        ...settings,
        variants: settings.variants.filter(variant => variant.id !== id)
    };
}

export function renameAlertVariant(settings: AlertSettingsData, id: string, newId: string): AlertSettingsData {
    if (id === "default") {
        return settings;
    }

    return {
        ...settings,
        variants: settings.variants.map(variant =>
            variant.id === id
                ? {
                      ...variant,
                      id: newId
                  }
                : variant
        )
    };
}

/*
 * Devuelve la variante que debe utilizar una alerta
 * según el valor del campo definido en variantsRule.
 */
export function resolveAlertVariant(
    settings: AlertSettingsData,

    value: number
): AlertSettingsVariant {
    const variants = [...settings.variants].sort((a, b) => a.threshold - b.threshold);

    let selected = settings.default;

    for (const variant of variants) {
        if (value >= variant.threshold) {
            selected = variant;
        } else {
            break;
        }
    }

    return selected;
}
