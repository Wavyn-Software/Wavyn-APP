// shared/alerts/platform/youtube/Subscribe.ts
import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const Subscribe: AlertDefinition = {
    id: StreamElementsEventType.Subscribe,

    title: "Membresía",

    icon: "⭐",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que con la nueva membresía."
        },
        {
            name: "months",
            description: "Número de meses de la membresía."
        },
        {
            name: "tier",
            description: "Tier de la membresía (1, 2 o 3)."
        }
    ],

    settings: {
        id: "subscribe",

        title: "Membresía",

        icon: "⭐",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: DefaultData["streamelements.youtube.subscribe.title"],
                type: "text"
            },
            {
                key: "subtitle",
                label: "Subtítulo",
                description: "Variables disponibles: {user} {months} {tier}",
                placeholder: DefaultData["streamelements.youtube.subscribe.subtitle"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.youtube.subscribe.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.youtube.subscribe.priority"],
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

export default Subscribe;
