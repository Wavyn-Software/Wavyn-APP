import AssetType from "@/shared/models/AssetType";

import { AlertDefinition } from "./AlertDefinition";

const Raid: AlertDefinition = {
    id: "raid",

    title: "Raid",

    icon: "🚀",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que inicia el raid."
        },
        {
            name: "viewers",
            description: "Número de espectadores del raid."
        }
    ],

    settings: {
        id: "raid",

        title: "Raid",

        icon: "🚀",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: "🚀 ¡Raid recibido!",
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {viewers}",
                placeholder: "¡{user} está haciendo un raid con {viewers} espectadores!",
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

export default Raid;
