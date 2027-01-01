// shared/models/AlertSettingsStorage.ts

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import { EventsWithMessage } from "@/shared/alerts/StreamElementsEventType";
import { ALERT_THRESHOLD_MINIMUMS } from "@/shared/alerts/AlertThresholds";
import type { TikTokVoice } from "@/shared/models/TtsVoice";
import type { Platform } from "@wavyn/core/shared/Platform";
import type { AlertSettingsData } from "./AlertSettings";
import type { AlertSettingsVariant } from "./AlertSettingsVariant";
import { DEFAULT_CUSTOM_OVERLAY_SETTINGS, parseCustomOverlaySettings } from "./CustomOverlaySettings";
import { DEFAULT_ALERT_VISUAL_SETTINGS, parseAlertVisualSettings, serializeAlertVisualSettings } from "./AlertVisualSettings";

const DEFAULT_ALERT_TTS_SETTINGS = {
    enabled: false,

    voice: undefined
};

function supportsTts(alertType: StreamElementsEventType): boolean {
    return EventsWithMessage.includes(alertType);
}

function getAlertKey(platform: Platform, alertType: StreamElementsEventType) {
    return `streamelements.${platform}.${alertType}`;
}

function createDefaultVariant(
    platform: Platform,
    alertType: StreamElementsEventType,
    settings: Record<string, string>
): AlertSettingsVariant {
    const key = getAlertKey(platform, alertType);
    const threshold = ALERT_THRESHOLD_MINIMUMS[alertType] ?? 0;

    const variant: AlertSettingsVariant = {
        id: "default",

        threshold,

        title: settings[`${key}.title`] ?? "",

        subtitle: settings[`${key}.subtitle`] ?? "",

        image: settings[`${key}.image`] ?? null,

        sound: settings[`${key}.sound`] ?? null,

        visual: parseAlertVisualSettings(
            settings[`${key}.visual`] ?? serializeAlertVisualSettings(DEFAULT_ALERT_VISUAL_SETTINGS)
        ),

        custom: DEFAULT_CUSTOM_OVERLAY_SETTINGS
    };

    if (supportsTts(alertType)) {
        variant.tts = {
            ...DEFAULT_ALERT_TTS_SETTINGS,

            enabled: settings[`${key}.tts.enabled`] === "true",

            voice: (settings[`${key}.tts.voice`] ?? undefined) as TikTokVoice | undefined
        };
    }

    return variant;
}

function normalizeVariant(variant: AlertSettingsVariant, alertType: StreamElementsEventType): AlertSettingsVariant {
    const normalized = {
        ...variant,
        custom: parseCustomOverlaySettings(variant.custom)
    };

    if (!supportsTts(alertType)) {
        const { tts, ...rest } = normalized;

        return rest;
    }

    return {
        ...normalized,

        tts: {
            ...DEFAULT_ALERT_TTS_SETTINGS,

            ...variant.tts
        }
    };
}

export function getAlertSettings(
    platform: Platform,

    alertType: StreamElementsEventType,

    settings: Record<string, string>
): AlertSettingsData {
    const key = getAlertKey(platform, alertType);

    const value = settings[`${key}.data`];

    if (!value) {
        return {
            default: createDefaultVariant(platform, alertType, settings),

            variants: []
        };
    }

    try {
        const parsed = JSON.parse(value) as AlertSettingsData;

        return {
            default: normalizeVariant(parsed.default, alertType),

            variants: parsed.variants.map(variant => normalizeVariant(variant, alertType))
        };
    } catch {
        return {
            default: createDefaultVariant(platform, alertType, settings),

            variants: []
        };
    }
}

export function saveAlertSettings(
    platform: Platform,
    alertType: StreamElementsEventType,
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

/** El campo de las condiciones de una variante con su recompensa. */
export const REWARD_CONDITION = "rewardId";

/** La variante de una recompensa concreta, si la tiene. */
export const getRewardVariant = (variants: readonly AlertSettingsVariant[], rewardId: string) =>
    variants.find(variant => variant.conditions?.[REWARD_CONDITION] === rewardId);

/** Si una recompensa muestra alerta: ni quitada en la general ni con su variante desactivada. */
export const isRewardAlertOn = (general: AlertSettingsVariant, variants: readonly AlertSettingsVariant[], rewardId: string) =>
    !general.mutedRewards?.includes(rewardId) && getRewardVariant(variants, rewardId)?.enabled !== false;

/** Elige si unas recompensas muestran alerta. */
export function setRewardAlerts(settings: AlertSettingsData, rewardIds: readonly string[], on: boolean): AlertSettingsData {
    const others = (settings.default.mutedRewards ?? []).filter(id => !rewardIds.includes(id));

    return {
        ...settings,
        default: { ...settings.default, mutedRewards: on ? others : [...others, ...rewardIds] },
        // Solo la lista de la general dice cuáles no: una variante desactivada las contradiría al volver a activarlas
        variants: settings.variants.map(variant =>
            rewardIds.includes(variant.conditions?.[REWARD_CONDITION] ?? "") ? { ...variant, enabled: true } : variant
        )
    };
}

export function createAlertVariant(
    settings: AlertSettingsData,
    id: string,
    conditions?: AlertSettingsVariant["conditions"]
): AlertSettingsData {
    const variants = [settings.default, ...settings.variants];

    const maxThreshold = Math.max(...variants.map(variant => variant.threshold));

    return {
        ...settings,
        variants: [
            ...settings.variants,
            {
                ...settings.default,
                mutedRewards: undefined,
                conditions,
                id,
                threshold: maxThreshold + 1
            }
        ]
    };
}

export function duplicateAlertVariant(
    settings: AlertSettingsData,
    sourceId: string,
    id: string,
    conditions?: AlertSettingsVariant["conditions"]
): AlertSettingsData {
    const source = getAlertVariant(settings, sourceId);

    const variants = [settings.default, ...settings.variants];

    const maxThreshold = Math.max(...variants.map(variant => variant.threshold));

    return {
        ...settings,
        variants: [
            ...settings.variants,
            {
                ...source,
                mutedRewards: undefined,
                conditions: conditions ?? source.conditions,
                id,
                threshold: maxThreshold + 1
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
    value: number,
    selector?: {
        field: string;
        value: string;
    }
): AlertSettingsVariant {
    const allVariants = [...settings.variants].sort((a, b) => a.threshold - b.threshold);

    if (selector) {
        const matchingVariants = allVariants.filter(variant => variant.conditions?.[selector.field] === selector.value);

        const matchingVariant = resolveThresholdVariant(settings.default, matchingVariants, value);

        if (matchingVariant) {
            return matchingVariant;
        }

        const generalVariants = allVariants.filter(
            variant => !variant.conditions?.[selector.field] || variant.conditions[selector.field] === "all"
        );

        return resolveThresholdVariant(settings.default, generalVariants, value) ?? settings.default;
    }

    return resolveThresholdVariant(settings.default, allVariants, value) ?? settings.default;
}

function resolveThresholdVariant(
    defaultVariant: AlertSettingsVariant,
    variants: AlertSettingsVariant[],
    value: number
): AlertSettingsVariant | undefined {
    let selected = defaultVariant;

    for (const variant of variants) {
        if (value >= variant.threshold) {
            selected = variant;
        } else {
            break;
        }
    }

    return selected === defaultVariant ? undefined : selected;
}
