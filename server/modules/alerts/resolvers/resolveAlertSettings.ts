// server/modules/alerts/resolvers/resolveAlertSettings.ts

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

import { getAlertSettings, resolveAlertVariant } from "@/shared/models/AlertSettingsStorage";

import { serializeAlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import { parseCustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";

import { Platform } from "@/shared/platform/Platform";

interface SettingsStoreLike {
    get(key: string): string | null;
}

export function resolveAlertSettings(
    platform: Platform,
    definition: AlertDefinition,
    payload: Record<string, unknown>,
    store: SettingsStoreLike
) {
    const settingsKey = `streamelements.${platform}.${definition.id}`;

    /*
     * Cargamos todas las settings almacenadas para poder construir
     * el AlertSettingsData.
     */
    const rawSettings: Record<string, string> = {};

    for (const field of definition.settings.fields) {
        const key = `${settingsKey}.${field.key}`;

        rawSettings[key] = store.get(key) ?? field.placeholder ?? "";
    }

    /*
     * Si existe el nuevo sistema (.data), lo utilizamos.
     */
    const data = store.get(`${settingsKey}.data`);

    if (data) {
        rawSettings[`${settingsKey}.data`] = data;
    }

    const alertSettings = getAlertSettings(platform, definition.id, rawSettings);

    let variant = alertSettings.default;

    if (definition.variantsRule) {
        // Sin umbral (puntos): cualquier variante de la recompensa vale, sea cual sea el valor.
        const value = definition.variantsRule.withoutThreshold
            ? Number.MAX_SAFE_INTEGER
            : Number(payload[definition.variantsRule.field] ?? 0);

        // El tier solo existe en Twitch; el resto de selectores (la recompensa de los puntos) en todas.
        const rawSelector = definition.variantsRule.selector;
        const selector = rawSelector && (rawSelector.field !== "tier" || platform === Platform.Twitch) ? rawSelector : undefined;

        variant = resolveAlertVariant(
            alertSettings,
            value,
            selector
                ? {
                      field: selector.field,
                      value: String(payload[selector.field] ?? (selector.field === "tier" ? "1" : ""))
                  }
                : undefined
        );
    }

    return {
        /*
         * Configuración general
         */
        enabled: store.get(`${settingsKey}.enabled`) ?? "true",

        /** La variante que le toca al evento puede estar desactivada (p. ej. una recompensa concreta de los puntos). */
        variantEnabled: variant.enabled !== false,

        duration: store.get(`${settingsKey}.duration`) ?? "5000",

        priority: store.get(`${settingsKey}.priority`) ?? "0",

        /*
         * Configuración dependiente de la variante
         */
        title: variant.title,

        subtitle: variant.subtitle,

        image: variant.image ?? "",

        sound: variant.sound ?? "",

        soundVolume: variant.soundVolume ?? 1,

        tts: variant.tts,

        visual: serializeAlertVisualSettings(variant.visual),

        custom: JSON.stringify(parseCustomOverlaySettings(variant.custom))
    };
}
