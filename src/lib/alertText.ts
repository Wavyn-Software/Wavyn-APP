// src/lib/alertText.ts

import type { AlertView } from "@/shared/models/AlertView";

/**
 * Resuelve los textos con singular/plural, escritos como `[singular|plural]`.
 */
export function resolvePluralText(text: string | undefined, isPlural: boolean) {
    return text?.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, singular: string, plural: string) => (isPlural ? plural : singular));
}

/** Los datos del evento que son una cantidad: con ellos se elige entre el singular y el plural. */
const QUANTITIES = ["count", "months", "viewers", "bits", "kicks", "amount", "cost"] as const;

/** Si una alerta con estas variables tiene una cantidad, y por tanto sirve de algo `[singular|plural]`. */
export function hasQuantity(variables: readonly { name: string }[]): boolean {
    return variables.some(({ name }) => (QUANTITIES as readonly string[]).includes(name));
}

/**
 * `true` si la cantidad del evento (regalos, meses, espectadores, bits...) es mayor que 1.
 */
export function isPlural({ payload }: Pick<AlertView, "payload">): boolean {
    const data = payload as Partial<Record<(typeof QUANTITIES)[number], unknown>> | undefined;

    for (const name of QUANTITIES) {
        const value = Number(data?.[name] ?? 0);

        if (value) return value > 1;
    }

    return false;
}
