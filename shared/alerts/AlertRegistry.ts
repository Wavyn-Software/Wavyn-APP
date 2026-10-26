// shared/alerts/AlertRegistry.ts
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import { Platform } from "@/shared/platform/Platform";

import createAlertDefinition, { type AlertSpec } from "./createAlertDefinition";
import EmptyAlert from "./EmptyAlert";

const Follow: AlertSpec = {
    id: StreamElementsEventType.Follow,
    title: "Follow",
    icon: "❤️",
    variables: [{ name: "user", description: "Nombre del usuario." }]
};

const Subscribe: AlertSpec = {
    id: StreamElementsEventType.Subscribe,
    title: "Suscripción",
    icon: "⭐",
    variables: [
        { name: "user", description: "Nombre del usuario que se ha suscrito." },
        { name: "months", description: "Número de meses de la suscripción." },
        { name: "tier", description: "Tier de la suscripción (1, 2 o 3)." }
    ],
    variantsRule: { field: "months", label: "Meses", min: 0, step: 1 }
};

const SubscribeGifted: AlertSpec = {
    id: StreamElementsEventType.SubscribeGifted,
    title: "Suscripción regalada",
    icon: "🎁",
    variables: [
        { name: "user", description: "Nombre del usuario que ha regalado la suscripción." },
        { name: "count", description: "Número de suscripciones regaladas." }
    ],
    variantsRule: { field: "count", label: "Suscripciones regaladas", min: 0, step: 1 }
};

const SubscribePrime: AlertSpec = {
    id: StreamElementsEventType.SubscribePrime,
    title: "Suscripción Prime",
    icon: "👑",
    variables: [
        { name: "user", description: "Nombre del usuario que se suscribe." },
        { name: "months", description: "Número de meses de la suscripción." }
    ],
    variantsRule: { field: "months", label: "Meses", min: 0, step: 1 }
};

const Raid: AlertSpec = {
    id: StreamElementsEventType.Raid,
    title: "Raid",
    icon: "👥",
    variables: [
        { name: "user", description: "Nombre del usuario que inicia el raid." },
        { name: "viewers", description: "Número de espectadores del raid." }
    ],
    variantsRule: { field: "viewers", label: "Espectadores", min: 0, step: 1 }
};

const Tip: AlertSpec = {
    id: StreamElementsEventType.Tip,
    title: "Donación",
    icon: "💶",
    variables: [
        { name: "user", description: "Nombre del usuario que dona." },
        { name: "amount", description: "Cantidad donada" },
        { name: "currency", description: "Moneda de la donación" }
    ],
    variantsRule: { field: "amount", label: "Donación", min: 0, step: 1 }
};

const Cheer: AlertSpec = {
    id: StreamElementsEventType.Cheer,
    title: "Cheer",
    icon: "💎",
    variables: [
        { name: "user", description: "Nombre del usuario que hace cheer." },
        { name: "bits", description: "Número de bits enviados." }
    ],
    variantsRule: { field: "bits", label: "Bits", min: 0, step: 1 }
};

/*
 * Twitch permite limitar las variantes de suscripción por tier.
 */
const TwitchSubscribe: AlertSpec = {
    ...Subscribe,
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

/*
 * En YouTube, seguir es "suscribirse" y suscribirse es "hacerse miembro".
 */
const YouTubeFollow: AlertSpec = { ...Follow, title: "Suscripción" };

const YouTubeSubscribe: AlertSpec = {
    ...Subscribe,
    title: "Membresía",
    variables: [
        { name: "user", description: "Nombre del usuario con la nueva membresía." },
        { name: "months", description: "Número de meses de la membresía." },
        { name: "tier", description: "Tier de la membresía (1, 2 o 3)." }
    ]
};

const YouTubeSubscribeGifted: AlertSpec = {
    ...SubscribeGifted,
    title: "Membresía regalada",
    variables: [
        { name: "user", description: "Nombre del usuario que ha regalado la membresía." },
        { name: "count", description: "Número de membresías regaladas." }
    ],
    variantsRule: { field: "count", label: "Membresías regaladas", min: 0, step: 1 }
};

const ALERT_SPECS: Record<Platform, AlertSpec[]> = {
    [Platform.Twitch]: [Follow, TwitchSubscribe, SubscribeGifted, SubscribePrime, Raid, Tip, Cheer],

    [Platform.Kick]: [Follow, Subscribe, SubscribeGifted, Tip],

    [Platform.YouTube]: [YouTubeFollow, YouTubeSubscribe, YouTubeSubscribeGifted, Tip]
};

const AlertRegistry = Object.fromEntries(
    Object.entries(ALERT_SPECS).map(([platform, specs]) => [
        platform,
        specs.map(spec => createAlertDefinition(platform as Platform, spec))
    ])
) as Record<Platform, AlertDefinition[]>;

export function getAlerts(platform: Platform): AlertDefinition[] {
    return AlertRegistry[platform]?.length ? AlertRegistry[platform] : [EmptyAlert];
}

/**
 * Definición de una alerta para una plataforma. Si la plataforma no la tiene,
 * se usa la de Twitch, que incluye todos los tipos.
 */
export function getAlertDefinition(platform: Platform, type: string): AlertDefinition | undefined {
    return (
        AlertRegistry[platform]?.find(definition => definition.id === type) ??
        AlertRegistry[Platform.Twitch].find(definition => definition.id === type)
    );
}

export default AlertRegistry;
