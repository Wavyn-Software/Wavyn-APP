// shared/alerts/Cheer.ts

import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import type { AlertDefinition } from "./AlertDefinition";

const Cheer: AlertDefinition = {
    id: "cheer",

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
                placeholder: DefaultData["cheer.title"],
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {bits}",
                placeholder: DefaultData["cheer.message"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["cheer.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["cheer.priority"],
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
