// shared/alerts/AlertVariantRule.ts

export interface AlertVariantRule {
    /**
     * Campo del payload que se utilizará para comparar.
     * months, amount, bits, viewers, count...
     */
    field: string;

    /**
     * Nombre que verá el usuario.
     */
    label: string;

    /**
     * Valor mínimo permitido.
     */
    min: number;

    /**
     * Incremento del input.
     */
    step: number;

    /**
     * Unidad opcional.
     */
    unit?: string;

    /**
     * Selector opcional para limitar una variante a una categoría,
     * como el tier de una suscripción.
     */
    selector?: {
        field: string;
        label: string;
        options: {
            value: string;
            label: string;
        }[];
    };
}
