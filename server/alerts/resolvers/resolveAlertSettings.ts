import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

interface SettingsStoreLike {
    get(key: string): string | null;
}

export function resolveAlertSettings(definition: AlertDefinition, store: SettingsStoreLike) {
    return Object.fromEntries(
        definition.settings.fields.map(field => {
            const key = `${definition.id}.${field.key}`;
            const storedValue = store.get(key);
            const fallback = field.placeholder ?? "";

            return [field.key, storedValue ?? fallback];
        })
    ) as Record<string, string>;
}
