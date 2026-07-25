import AssetType from "@/shared/models/AssetType";

import { AlertDefinition } from "./AlertDefinition";

const GiftedSubscription: AlertDefinition = {
    id: "subscribe-gifted",

    title: "Suscripción regalada",

    icon: "🎁",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que ha regalado la suscripción."
        },
        {
            name: "months",
            description: "Número de meses que dura el regalo."
        },
        {
            name: "tier",
            description: "Tier de la suscripción regalad a (1, 2 o 3)."
        }
    ],

    settings: {
        id: "subscribe-gifted",

        title: "Suscripción regalada",

        icon: "🎁",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: "🎁 ¡Suscripción regalada!",
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {months} {tier}",
                placeholder: "¡{user} ha regalado una suscripción Tier {tier} por {months} meses!",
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

export default GiftedSubscription;
