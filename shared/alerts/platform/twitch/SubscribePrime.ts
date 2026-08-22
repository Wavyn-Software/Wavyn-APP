// shared/alerts/platform/twitch/SubscribePrime.ts

import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const SubscribePrime: AlertDefinition = {
    id: StreamElementsEventType.SubscribePrime,

    title: "Suscripción Prime",

    icon: "👑",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que se suscribe."
        },
        {
            name: "months",
            description: "Número de meses de la suscripción."
        }
    ],

    settings: {
        id: "subscribe-prime",

        title: "Suscripción Prime",

        icon: "👑",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: DefaultData["streamelements.twitch.subscribe-prime.title"],
                type: "text"
            },
            {
                key: "subtitle",
                label: "Subtítulo",
                description: "Variables disponibles: {user} {months}",
                placeholder: DefaultData["streamelements.twitch.subscribe-prime.subtitle"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.twitch.subscribe-prime.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.twitch.subscribe-prime.priority"],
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
        field: "months",
        label: "Meses",
        min: 0,
        step: 1
    }
};

export default SubscribePrime;
