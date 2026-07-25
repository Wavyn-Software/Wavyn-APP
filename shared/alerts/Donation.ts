import AssetType from "@/shared/models/AssetType";

import { AlertDefinition } from "./AlertDefinition";

const Donation: AlertDefinition = {
    id: "donation",

    title: "Donación",

    icon: "💸",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que dona."
        },
        {
            name: "amount",
            description: "Monto donado."
        }
    ],

    settings: {
        id: "donation",

        title: "Donación",

        icon: "💸",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: "💸 ¡Nueva donación!",
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {amount}",
                placeholder: "¡{user} ha donado {amount}!",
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

export default Donation;
