// shared/alerts/platform/twitch/Donation.ts
import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const Donation: AlertDefinition = {
    id: "donation",

    title: "Donación",

    icon: "💶",

    variables: [
        {
            name: "user",
            description: "Nombre del usuario que dona."
        },
        {
            name: "amount",
            description: "Cantidad donada"
        },
        {
            name: "currency",
            description: "Moneda de la donación"
        }
    ],

    settings: {
        id: "donation",

        title: "Donación",

        icon: "💶",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: DefaultData["streamelements.twitch.donation.title"],
                type: "text"
            },
            {
                key: "message",
                label: "Mensaje",
                description: "Variables disponibles: {user} {amount}",
                placeholder: DefaultData["streamelements.twitch.donation.message"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.twitch.donation.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.twitch.donation.priority"],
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
        field: "amount",
        label: "Donación",
        min: 0,
        step: 1
    }
};

export default Donation;
