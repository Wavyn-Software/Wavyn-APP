// shared/alerts/platform/youtube/Tip.ts
import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const Tip: AlertDefinition = {
    id: StreamElementsEventType.Tip,

    title: "Donación",

    icon: "💶",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que dona."
        },
        {
            name: "amount",
            description: "Cantidad donada"
        },
        {
            name: "currency",
            description: "Moneda de la donación"
        }
    ],

    settings: {
        id: "tip",

        title: "Donación",

        icon: "💶",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: DefaultData["streamelements.youtube.tip.title"],
                type: "text"
            },
            {
                key: "subtitle",
                label: "Subtítulo",
                description: "Variables disponibles: {user} {amount}",
                placeholder: DefaultData["streamelements.youtube.tip.subtitle"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.youtube.tip.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.youtube.tip.priority"],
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
        field: "amount",
        label: "Donación",
        min: 0,
        step: 1
    }
};

export default Tip;
