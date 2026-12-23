// src/lib/eventIcons.ts

import { Activity, Award, CircleEuro, Crown, Gift, Heart, Info, type LucideIcon, Megaphone, Sparkles, Star, Users } from "lucide-react";

import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { ChatEventKind } from "@wavyn/core/shared/ChatMessage";

/**
 * Icono de cada tipo de evento, el mismo en todo el proyecto: selector y cola de alertas, simular eventos, feed de
 * actividad y Multi Chat. Bits y KICKs comparten icono (cada uno con su color).
 */
export const EVENT_TYPE_ICONS: Record<StreamElementsEventType, LucideIcon> = {
    [StreamElementsEventType.Follow]: Heart,
    [StreamElementsEventType.Subscribe]: Star,
    [StreamElementsEventType.SubscribePrime]: Crown,
    [StreamElementsEventType.SubscribeGifted]: Gift,
    [StreamElementsEventType.Raid]: Users,
    [StreamElementsEventType.Tip]: CircleEuro,
    [StreamElementsEventType.Cheer]: Sparkles,
    [StreamElementsEventType.Kicks]: Sparkles,
    [StreamElementsEventType.Redemption]: Award,
    [StreamElementsEventType.None]: Activity
};

/**
 * Color de cada tipo de evento, el mismo en todo el proyecto (feed, alertas, simular eventos, Multi Chat). Bits y KICKs
 * comparten icono pero no color (el de Kick).
 */
export const EVENT_TYPE_COLORS: Record<StreamElementsEventType, string> = {
    [StreamElementsEventType.Follow]: "#548cff",
    [StreamElementsEventType.Subscribe]: "#a77bff",
    [StreamElementsEventType.SubscribePrime]: "#38bdf8",
    [StreamElementsEventType.SubscribeGifted]: "#f472b6",
    [StreamElementsEventType.Raid]: "#f59e0b",
    [StreamElementsEventType.Tip]: "#35c98f",
    [StreamElementsEventType.Cheer]: "#2dd4bf",
    [StreamElementsEventType.Kicks]: "#53fc18",
    [StreamElementsEventType.Redemption]: "#38bdf8",
    [StreamElementsEventType.None]: "#a5b0c2"
};

/** Color de un tipo de evento (o el neutro si no se conoce). */
export function eventTypeColor(type: string): string {
    return EVENT_TYPE_COLORS[type as StreamElementsEventType] ?? EVENT_TYPE_COLORS[StreamElementsEventType.None];
}

/** Icono de un tipo de evento (o uno genérico si no se conoce). */
export function eventTypeIcon(type: string): LucideIcon {
    return EVENT_TYPE_ICONS[type as StreamElementsEventType] ?? Activity;
}

/** Avisos del chat (Multi Chat y overlays): los mismos colores que el tipo de evento al que corresponden. */
export const CHAT_EVENT_COLORS: Record<ChatEventKind, string> = {
    subscription: EVENT_TYPE_COLORS[StreamElementsEventType.Subscribe],
    resubscription: EVENT_TYPE_COLORS[StreamElementsEventType.Subscribe],
    gift: EVENT_TYPE_COLORS[StreamElementsEventType.SubscribeGifted],
    "community-gift": EVENT_TYPE_COLORS[StreamElementsEventType.SubscribeGifted],
    raid: EVENT_TYPE_COLORS[StreamElementsEventType.Raid],
    bits: EVENT_TYPE_COLORS[StreamElementsEventType.Cheer],
    kicks: EVENT_TYPE_COLORS[StreamElementsEventType.Kicks],
    redemption: EVENT_TYPE_COLORS[StreamElementsEventType.Redemption],
    announcement: EVENT_TYPE_COLORS[StreamElementsEventType.Follow],
    other: EVENT_TYPE_COLORS[StreamElementsEventType.None]
};

/** Avisos del Multi Chat: los mismos iconos que el tipo de evento al que corresponden. */
export const CHAT_EVENT_ICONS: Record<ChatEventKind, LucideIcon> = {
    subscription: EVENT_TYPE_ICONS[StreamElementsEventType.Subscribe],
    resubscription: EVENT_TYPE_ICONS[StreamElementsEventType.Subscribe],
    gift: EVENT_TYPE_ICONS[StreamElementsEventType.SubscribeGifted],
    "community-gift": EVENT_TYPE_ICONS[StreamElementsEventType.SubscribeGifted],
    raid: EVENT_TYPE_ICONS[StreamElementsEventType.Raid],
    bits: EVENT_TYPE_ICONS[StreamElementsEventType.Cheer],
    kicks: EVENT_TYPE_ICONS[StreamElementsEventType.Kicks],
    redemption: EVENT_TYPE_ICONS[StreamElementsEventType.Redemption],
    announcement: Megaphone,
    other: Info
};
