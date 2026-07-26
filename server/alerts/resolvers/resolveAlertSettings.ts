// server/alerts/resolvers/resolveAlertSettings.ts

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

interface SettingsStoreLike {
    get(key: string): string | null;
}

export function resolveAlertSettings(definition: AlertDefinition, store: SettingsStoreLike) {
    const settings = Object.fromEntries(
        definition.settings.fields.map(field => {
            const key = `${definition.id}.${field.key}`;

            const storedValue = store.get(key);

            const fallback = field.placeholder ?? "";

            return [field.key, storedValue ?? fallback];
        })
    ) as Record<string, string>;

    /*
     * La configuración visual no pertenece a los fields
     * normales del formulario, pero se almacena como:
     *
     * follow.visual
     * subscribe.visual
     * raid.visual
     * ...
     */
    const visual = store.get(`${definition.id}.visual`);

    if (visual !== null) {
        settings.visual = visual;
    }

    return settings;
}
