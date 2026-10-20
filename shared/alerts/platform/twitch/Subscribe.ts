// shared/alerts/platform/twitch/Subscribe.ts
import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const Subscribe: AlertDefinition = {
    id: StreamElementsEventType.Subscribe,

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
                placeholder: DefaultData["streamelements.twitch.subscribe.title"],
                type: "text"
            },
            {
                key: "subtitle",
                label: "Subtítulo",
                description: "Variables disponibles: {user} {months} {tier}",
                placeholder: DefaultData["streamelements.twitch.subscribe.subtitle"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.twitch.subscribe.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.twitch.subscribe.priority"],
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
        step: 1,
        selector: {
            field: "tier",
            label: "Tier",
            options: [
                { value: "all", label: "Todos los tiers" },
                { value: "1", label: "Tier 1" },
                { value: "2", label: "Tier 2" },
                { value: "3", label: "Tier 3" }
            ]
        }
    }
};

export default Subscribe;
