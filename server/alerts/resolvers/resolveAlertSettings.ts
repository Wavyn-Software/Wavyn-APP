// server/alerts/resolvers/resolveAlertSettings.ts

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

import { getAlertSettings, resolveAlertVariant } from "@/shared/models/AlertSettingsStorage";

import { serializeAlertVisualSettings } from "@/shared/models/AlertVisualSettings";

interface SettingsStoreLike {
    get(key: string): string | null;
}

export function resolveAlertSettings(
    definition: AlertDefinition,

    payload: Record<string, unknown>,

    store: SettingsStoreLike
) {
    /*
     * Cargamos todas las settings almacenadas para poder construir
     * el AlertSettingsData.
     */
    const rawSettings: Record<string, string> = {};

    for (const field of definition.settings.fields) {
        const key = `${definition.id}.${field.key}`;

        rawSettings[key] = store.get(key) ?? field.placeholder ?? "";
    }

    /*
     * Si existe el nuevo sistema (.data), lo utilizamos.
     */
    const data = store.get(`${definition.id}.data`);

    if (data) {
        rawSettings[`${definition.id}.data`] = data;
    }

    const alertSettings = getAlertSettings(definition.id, rawSettings);

    let variant = alertSettings.default;

    if (definition.variantsRule) {
        const value = Number(payload[definition.variantsRule.field] ?? 0);

        variant = resolveAlertVariant(alertSettings, value);
    }

    return {
        /*
         * Configuración general
         */
        enabled: store.get(`${definition.id}.enabled`) ?? "true",

        duration: store.get(`${definition.id}.duration`) ?? "5000",

        priority: store.get(`${definition.id}.priority`) ?? "0",

        /*
         * Configuración dependiente de la variante
         */
        title: variant.title,

        message: variant.message,

        image: variant.image ?? "",

        sound: variant.sound ?? "",

        visual: serializeAlertVisualSettings(variant.visual)
    };
}
