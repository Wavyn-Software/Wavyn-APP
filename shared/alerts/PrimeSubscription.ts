import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import type { AlertDefinition } from "./AlertDefinition";

const PrimeSubscription: AlertDefinition = {
    id: "subscribe-prime",

    title: "Suscripción Prime",

    icon: "👑",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que se suscribe."
        },
        {
            name: "months",
            description: "Número de meses de la suscripción."
        }
    ],

    settings: {
        id: "subscribe-prime",

        title: "Suscripción Prime",

        icon: "👑",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: DefaultData["subscribe-prime.title"],
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {months}",
                placeholder: DefaultData["subscribe-prime.message"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["subscribe-prime.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["subscribe-prime.priority"],
                type: "number"
            },
            {
                key: "sound",
                label: "Sonido",
                type: AssetType.Audio
            },
            {
                key: "image",
                label: "Imagen",
                type: AssetType.Image
            },
            {
                key: "enabled",
                label: "Activada",
                type: "boolean"
            },
            {
                key: "variants",
                label: "Variantes",
                type: "variants"
            }
        ]
    },

    variantsRule: {
        field: "months",
        label: "Meses",
        min: 0,
        step: 1
    }
};

export default PrimeSubscription;
