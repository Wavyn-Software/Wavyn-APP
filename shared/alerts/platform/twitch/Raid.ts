// shared/alerts/platform/twitch/Raid.ts
import AssetType from "@/shared/models/AssetType";

import DefaultData from "@/server/config/defaults.json";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

const Raid: AlertDefinition = {
    id: StreamElementsEventType.Raid,

    title: "Raid",

    icon: "👥",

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

        icon: "👥",

        fields: [
            {
                key: "title",
                label: "Título",
                description: "Título que aparecerá en la alerta.",
                placeholder: DefaultData["streamelements.twitch.raid.title"],
                type: "text"
            },
            {
                key: "subtitle",
                label: "Subtítulo",
                description: "Variables disponibles: {user} {viewers}",
                placeholder: DefaultData["streamelements.twitch.raid.subtitle"],
                type: "textarea"
            },
            {
                key: "duration",
                label: "Duración",
                placeholder: DefaultData["streamelements.twitch.raid.duration"],
                type: "number"
            },
            {
                key: "priority",
                label: "Prioridad",
                placeholder: DefaultData["streamelements.twitch.raid.priority"],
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
        field: "viewers",
        label: "Espectadores",
        min: 0,
        step: 1
    }
};

export default Raid;
