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
     * Las variantes no tienen mínimo: solo se distinguen por el selector (p. ej. la recompensa de los puntos, que tiene un
     * coste fijo). No se muestra el campo "A partir de".
     */
    withoutThreshold?: boolean;

    /**
     * Selector opcional para limitar una variante a una categoría,
     * como el tier de una suscripción.
     */
    selector?: {
        field: string;
        label: string;
        /** Explicación bajo el selector ("Limita esta variante a un tier concreto o aplícala a todos."). */
        description?: string;
        /** La primera opción es la general ("all"); con `source`, el resto se cargan al editar. */
        options: {
            value: string;
            label: string;
        }[];
        /** Opciones cargadas de la plataforma: "rewards", las recompensas del canal (Twitch, Kick). */
        source?: "rewards";
    };
}
