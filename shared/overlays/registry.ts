// shared/overlays/registry.ts

export interface OverlayDefinition {
    id: string;

    name: string;

    description: string;

    route: string;
}

export const overlays: OverlayDefinition[] = [
    {
        id: "alerts",

        name: "Alertas",

        description: "Muestra las alertas del stream.",

        route: "/alerts"
    },

    {
        id: "countdown",

        name: "Cuenta atrás",

        description: "Temporizador configurable.",

        route: "/countdown"
    },

    {
        id: "clock",

        name: "Reloj",

        description: "Reloj para el directo.",

        route: "/clock"
    }
];
