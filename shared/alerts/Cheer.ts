import AssetType from "@/shared/models/AssetType";

import { AlertDefinition } from "./AlertDefinition";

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
                placeholder: "💎 ¡Nuevo Cheer!",
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {bits}",
                placeholder: "¡{user} ha enviado {bits} bits!",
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

export default Cheer;
