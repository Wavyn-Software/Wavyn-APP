// shared/models/ChatEventSettings.ts

import type { ChatEventKind, ChatMessage } from "@wavyn/core/shared/ChatMessage";

/** Avisos del chat (suscripciones, canjes, KICKs...) que se muestran en cada chat, separados por si llevan mensaje o no. */
export interface ChatEventSettings {
    /**
     * Avisos sin mensaje del usuario (una suscripción sin texto, un regalo, un raid...): salen como un mensaje sin contenido.
     * Desactivado: no se muestran.
     */
    withoutMessage: Record<ChatEventKind, boolean>;

    /**
     * Avisos con mensaje del usuario (una renovación con texto, un canje, KICKs con mensaje...): el mensaje dentro del
     * bloque del evento. Desactivado: el mensaje sale como uno normal, sin el evento.
     */
    withMessage: Record<ChatEventKind, boolean>;

    /** Las recompensas cuyos canjes no se muestran, por su id. Las nuevas del canal sí. */
    hiddenRewards: string[];
}

/** Tipos de aviso, en el orden en que aparecen en la configuración. */
export const CHAT_EVENT_KINDS: ChatEventKind[] = [
    "subscription",
    "resubscription",
    "gift",
    "community-gift",
    "raid",
    "bits",
    "kicks",
    "redemption",
    "announcement",
    "other"
];

/**
 * Avisos que pueden llegar sin mensaje del usuario. Los anuncios siempre llevan texto: no aparecen aquí.
 */
export const CHAT_EVENT_KINDS_WITHOUT_MESSAGE: ChatEventKind[] = CHAT_EVENT_KINDS.filter(kind => kind !== "announcement");

/**
 * Avisos que pueden llegar con mensaje del usuario. Los regalos de suscripciones (uno o a la comunidad) y los raids nunca
 * llevan mensaje (ni en Twitch ni en Kick): no aparecen aquí.
 */
export const CHAT_EVENT_KINDS_WITH_MESSAGE: ChatEventKind[] = CHAT_EVENT_KINDS.filter(
    kind => kind !== "gift" && kind !== "community-gift" && kind !== "raid"
);

const allEnabled = () => Object.fromEntries(CHAT_EVENT_KINDS.map(kind => [kind, true])) as Record<ChatEventKind, boolean>;

/** Por defecto, todos los avisos activados. */
export const DEFAULT_CHAT_EVENT_SETTINGS: ChatEventSettings = {
    withoutMessage: allEnabled(),
    withMessage: allEnabled(),
    hiddenRewards: []
};

/** Si el usuario ha escrito algo: un aviso puede llegar sin texto. */
export const hasMessage = ({ fragments }: ChatMessage) =>
    fragments?.some(({ type, text }) => type === "emote" || text.trim() !== "") ?? false;

/** Un aviso que se basta solo: no lleva mensaje y ya dice el nombre del usuario. */
export const isEventOnly = (message: ChatMessage) =>
    message.event !== undefined &&
    !hasMessage(message) &&
    message.event.text.toLowerCase().includes(message.user.displayName.toLowerCase());

/**
 * Aplica los ajustes de avisos a un mensaje: null si no se muestra (aviso sin mensaje desactivado) y, con un aviso con
 * mensaje desactivado, el mensaje sin el evento (como un mensaje normal).
 */
export function applyChatEventSettings(message: ChatMessage, settings: ChatEventSettings | undefined): ChatMessage | null {
    if (!message.event) {
        return message;
    }

    const kind = message.event.kind;
    const rewardId = message.event.redemption?.rewardId;
    const hidden = rewardId !== undefined && (settings?.hiddenRewards?.includes(rewardId) ?? false);

    if (!hasMessage(message)) {
        return !hidden && (settings?.withoutMessage[kind] ?? true) ? message : null;
    }

    if (!hidden && (settings?.withMessage[kind] ?? true)) {
        return message;
    }

    const { event: _event, ...rest } = message;

    return rest;
}
