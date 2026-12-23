// src/lib/chat/moderationLog.ts

import {
    Ban,
    Clock3,
    Crown,
    Gauge,
    Heart,
    MessageSquareX,
    Repeat,
    ShieldAlert,
    ShieldCheck,
    Smile,
    Star,
    Trash2,
    TriangleAlert,
    Undo2,
    UserCheck,
    type LucideIcon
} from "lucide-react";

import { formatDuration } from "@wavyn/core/lib/chat/userCard";

import type { ModerationLogEntry } from "@/shared/models/ModerationLogEntry";

const RED = "#ef4444";
const ORANGE = "#f97316";
const YELLOW = "#eab308";
const GREEN = "#22c55e";
const BLUE = "#3b82f6";
const PURPLE = "#a855f7";
const GRAY = "#94a3b8";

interface ActionInfo {
    icon: LucideIcon;
    color: string;
    label: (entry: ModerationLogEntry) => string;
}

const fixed = (text: string) => () => text;

/** Lo que se ve de cada acción. Las que no estén, con su nombre de Twitch. */
const ACTIONS: Record<string, ActionInfo> = {
    ban: { icon: Ban, color: RED, label: fixed("Baneo") },
    timeout: {
        icon: Clock3,
        color: ORANGE,
        label: ({ seconds }) => (seconds ? `Timeout de ${formatDuration(seconds)}` : "Timeout")
    },
    warn: { icon: TriangleAlert, color: YELLOW, label: fixed("Advertencia") },
    unban: { icon: Undo2, color: GREEN, label: fixed("Desbaneo") },
    untimeout: { icon: Undo2, color: GREEN, label: fixed("Timeout quitado") },
    approve_unban_request: { icon: UserCheck, color: GREEN, label: fixed("Solicitud de desbaneo aceptada") },
    deny_unban_request: { icon: Ban, color: RED, label: fixed("Solicitud de desbaneo rechazada") },
    mod: { icon: Crown, color: PURPLE, label: fixed("Nombrado moderador") },
    unmod: { icon: Crown, color: GRAY, label: fixed("Quitado de moderador") },
    vip: { icon: Star, color: PURPLE, label: fixed("Nombrado VIP") },
    unvip: { icon: Star, color: GRAY, label: fixed("Quitado de VIP") },

    delete: { icon: Trash2, color: ORANGE, label: fixed("Mensaje borrado") },
    automod_allow: { icon: ShieldCheck, color: GREEN, label: fixed("Mensaje de AutoMod aprobado") },
    automod_deny: { icon: MessageSquareX, color: RED, label: fixed("Mensaje de AutoMod rechazado") },
    clear: { icon: Trash2, color: RED, label: fixed("Chat vaciado") },

    slow: {
        icon: Gauge,
        color: BLUE,
        label: ({ seconds }) => (seconds ? `Modo lento: ${formatDuration(seconds)}` : "Modo lento")
    },
    slowoff: { icon: Gauge, color: GRAY, label: fixed("Modo lento desactivado") },
    followers: {
        icon: Heart,
        color: BLUE,
        label: ({ seconds }) => (seconds ? `Solo seguidores de ${formatDuration(seconds)}` : "Solo seguidores")
    },
    followersoff: { icon: Heart, color: GRAY, label: fixed("Solo seguidores desactivado") },
    subscribers: { icon: Star, color: BLUE, label: fixed("Solo suscriptores") },
    subscribersoff: { icon: Star, color: GRAY, label: fixed("Solo suscriptores desactivado") },
    emoteonly: { icon: Smile, color: BLUE, label: fixed("Solo emotes") },
    emoteonlyoff: { icon: Smile, color: GRAY, label: fixed("Solo emotes desactivado") },
    uniquechat: { icon: Repeat, color: BLUE, label: fixed("Mensajes únicos") },
    uniquechatoff: { icon: Repeat, color: GRAY, label: fixed("Mensajes únicos desactivado") },
    shield: { icon: ShieldAlert, color: RED, label: fixed("Modo escudo activado") },
    shieldoff: { icon: ShieldAlert, color: GRAY, label: fixed("Modo escudo desactivado") }
};

const FALLBACK: ActionInfo = { icon: ShieldCheck, color: GRAY, label: ({ action }) => action };

export function describeAction(entry: ModerationLogEntry): { icon: LucideIcon; color: string; label: string } {
    const info = ACTIONS[entry.action] ?? FALLBACK;

    return { icon: info.icon, color: info.color, label: info.label(entry) };
}
