// shared/alerts/platform/twitch/Cheer.ts

import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const Cheer: AlertDefinition = {
    id: StreamElementsEventType.Cheer,

    title: "Cheer",

    icon: "💎",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que hace cheer."
        },
        {
            name: "bits",
            description: "Número de bits enviados."
        }
    ],

    settings: {
        id: "cheer",

        title: "Cheer",

        icon: "💎",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: DefaultData["streamelements.twitch.cheer.title"],
                type: "text"
            },
            {
                key: "subtitle",
                label: "Subtítulo",
                description: "Variables disponibles: {user} {bits}",
                placeholder: DefaultData["streamelements.twitch.cheer.subtitle"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.twitch.cheer.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.twitch.cheer.priority"],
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
        field: "bits",
        label: "Bits",
        min: 0,
        step: 1
    }
};

export default Cheer;
