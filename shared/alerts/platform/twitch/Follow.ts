// shared/alerts/platform/twitch/Follow.ts
import DefaultData from "@/server/config/defaults.json";
import AssetType from "@/shared/models/AssetType";

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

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

                placeholder: DefaultData["streamelements.twitch.follow.title"],

                type: "text"
            },
            {
                key: "message",

                label: "Mensaje",

                description: "Variables disponibles: {user}",

                placeholder: DefaultData["streamelements.twitch.follow.message"],

                type: "textarea"
            },
            {
                key: "duration",

                label: "Duración",

                placeholder: DefaultData["streamelements.twitch.follow.duration"],

                type: "number"
            },
            {
                key: "priority",

                label: "Prioridad",

                placeholder: DefaultData["streamelements.twitch.follow.priority"],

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
