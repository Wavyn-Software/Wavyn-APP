import AssetType from "@/shared/models/AssetType";

import { AlertDefinition } from "./AlertDefinition";

const Subscribe: AlertDefinition = {
    id: "subscribe",

    title: "Suscripción",

    icon: "⭐",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que se ha suscrito."
        },
        {
            name: "months",
            description: "Número de meses de la suscripción."
        },
        {
            name: "tier",
            description: "Tier de la suscripción (1, 2 o 3)."
        },
        {
            name: "isPrime",
            description: "Indica si la suscripción es Prime."
        },
        {
            name: "isGifted",
            description: "Indica si la suscripción ha sido regalada."
        },
        {
            name: "isResub",
            description: "Indica si es una re-suscripción."
        }
    ],

    settings: {
        id: "subscribe",

        title: "Suscripción",

        icon: "⭐",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: "🎉 ¡Nueva suscripción!",
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {months} {tier} {isPrime} {isGifted} {isResub}",
                placeholder: "¡{user} se ha suscrito por {months} meses!",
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

export default Subscribe;
