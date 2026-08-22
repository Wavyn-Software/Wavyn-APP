// shared/alerts/platform/youtube/Follow.ts
import DefaultData from "@/server/config/defaults.json";
import AssetType from "@/shared/models/AssetType";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const Follow: AlertDefinition = {
    id: StreamElementsEventType.Follow,

    title: "Suscripción",

    icon: "❤️",

    variables: [
        {
            name: "user",

            description: "Nombre del usuario."
        }
    ],

    settings: {
        id: "follow",

        title: "Suscripción",

        icon: "❤️",

        fields: [
            {
                key: "title",

                label: "Título",

                description: "Título que aparecerá en la alerta.",

                placeholder: DefaultData["streamelements.youtube.follow.title"],

                type: "text"
            },
            {
                key: "subtitle",

                label: "Subtítulo",

                description: "Variables disponibles: {user}",

                placeholder: DefaultData["streamelements.youtube.follow.subtitle"],

                type: "textarea"
            },
            {
                key: "duration",

                label: "Duración",

                placeholder: DefaultData["streamelements.youtube.follow.duration"],

                type: "number"
            },
            {
                key: "priority",

                label: "Prioridad",

                placeholder: DefaultData["streamelements.youtube.follow.priority"],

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
