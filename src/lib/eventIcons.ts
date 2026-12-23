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

