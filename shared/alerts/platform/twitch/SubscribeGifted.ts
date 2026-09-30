// shared/alerts/platform/twitch/SuscribeGifted.ts

import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const SubscribeGifted: AlertDefinition = {
    id: StreamElementsEventType.SubscribeGifted,

    title: "Suscripción regalada",

    icon: "🎁",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que ha regalado la suscripción."
        },
        {
            name: "count",
            description: "Número de suscripciones regaladas."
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
                placeholder: DefaultData["streamelements.twitch.subscribe-gifted.title"],
                type: "text"
            },
            {
                key: "subtitle",
                label: "Subtítulo",
                description: "Variables disponibles: {user} {count}",
                placeholder: DefaultData["streamelements.twitch.subscribe-gifted.subtitle"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.twitch.subscribe-gifted.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.twitch.subscribe-gifted.priority"],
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
        field: "count",
        label: "Suscripciones regaladas",
        min: 0,
        step: 1
    }
};

export default SubscribeGifted;
