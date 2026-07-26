// shared/alerts/Follow.ts
import AssetType from "@/shared/models/AssetType";

import { AlertDefinition } from "./AlertDefinition";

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

                placeholder: "❤️ ¡Nuevo Follow!",

                type: "text"
            },
            {
                key: "message",

                label: "Mensaje",

                description: "Variables disponibles: {user}",

                placeholder: "¡{user} acaba de seguir el canal!",

                type: "textarea"
            },
            {
                key: "duration",

                label: "Duración",

                placeholder: "5000",

                type: "number"
            },
            {
                key: "priority",

                label: "Prioridad",

                placeholder: "0",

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
