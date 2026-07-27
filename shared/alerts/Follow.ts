import DefaultData from "@/server/config/defaults.json";
// shared/alerts/Follow.ts
import AssetType from "@/shared/models/AssetType";

import type { AlertDefinition } from "./AlertDefinition";

const Follow: AlertDefinition = {
    id: "follow",

    title: "Follow",

    icon: "❤️",

    variables: [
        {
            name: "user",

            description: "Nombre del usuario."
        }
    ],

    settings: {
        id: "follow",

        title: "Follow",

        icon: "❤️",

        fields: [
            {
                key: "title",

                label: "Título",

                description: "Título que aparecerá en la alerta.",

                placeholder: DefaultData["follow.title"],

                type: "text"
            },
            {
                key: "message",

                label: "Mensaje",

                description: "Variables disponibles: {user}",

                placeholder: DefaultData["follow.message"],

                type: "textarea"
            },
            {
                key: "duration",

                label: "Duración",

                placeholder: DefaultData["follow.duration"],

                type: "number"
            },
            {
                key: "priority",

                label: "Prioridad",

                placeholder: DefaultData["follow.priority"],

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
            }
        ]
    }
};

export default Follow;
