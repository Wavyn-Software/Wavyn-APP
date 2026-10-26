// src/lib/alertText.ts

import type { AlertView } from "@/shared/models/AlertView";

/**
 * Resuelve los textos con singular/plural, escritos como `[singular|plural]`.
 */
export function resolvePluralText(text: string | undefined, isPlural: boolean) {
    return text?.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, singular: string, plural: string) => (isPlural ? plural : singular));
}

/**
 * `true` si la cantidad del evento (regalos, meses, espectadores, bits) es mayor que 1.
 */
export function isPlural(alert: AlertView): boolean {
    const pluralValue =
        Number(alert.payload?.count ?? 0) ||
        Number(alert.payload?.months ?? 0) ||
        Number(alert.payload?.viewers ?? 0) ||
        Number(alert.payload?.bits ?? 0);

    return pluralValue > 1;
}
