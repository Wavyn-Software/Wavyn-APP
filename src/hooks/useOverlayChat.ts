// src/hooks/useOverlayChat.ts

import { useEffect, useMemo, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useChatPersistent from "@/hooks/useChatPersistent";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import useSevenTVEmotes from "@/hooks/useSevenTVEmotes";

import { decorateMessage, getMessageText, getPlatformSettingKey, type ChatPlatformKey } from "@wavyn/core/lib/chat/fragments";

import { applyChatEventSettings, type ChatEventSettings } from "@/shared/models/ChatEventSettings";
import { OVERLAYS } from "@/shared/overlays/OverlayRegistry";

type PlatformRecord<T> = Record<ChatPlatformKey, T>;

/**
 * Ajustes comunes a los overlays de chat que filtran mensajes.
 */
export interface FilterableChatSettings {
    enableChats: PlatformRecord<boolean>;
    ignoreCommands: PlatformRecord<boolean>;
    ignoreUsers: PlatformRecord<string[]>;
    enableEmote: { "7TV": boolean };
    messageTimeout: number;
    /** Los mensajes de los demás canales en un chat compartido. */
    showSharedChat: boolean;
    /** Avisos del chat que se muestran, con y sin mensaje (ChatEventsSection). */
    events: ChatEventSettings;
}

type ChatOverlayId = "chat" | "wa-chat" | "lineal-chat" | "vertical-chat";

interface OverlayChatOptions {
    /** Convierte las URL de los mensajes en enlaces. */
    parseLinks?: boolean;
}

/**
 * Lógica compartida de los overlays de chat (Chat, WA-Chat, Lineal-Chat y Vertical Chat):
 * filtra los mensajes de la caché según los ajustes, aplica el
 * tiempo de vida y añade emotes 7TV y emojis.
 */
export default function useOverlayChat<K extends ChatOverlayId>(overlay: K, { parseLinks = false }: OverlayChatOptions = {}) {
    const { settings, updateFromServer } = useOverlaySettingsOf(overlay);

    const { messages: allMessages, remove, removeByUserId, clear } = useChatPersistent({ includeSystem: true });
    const [now, setNow] = useState(() => Date.now());

    const getEmotes = useSevenTVEmotes(settings.enableEmote["7TV"]);

    useEvent<typeof settings>(OVERLAYS[overlay].updatedMessage, updateFromServer);

    const { enableChats, ignoreCommands, ignoreUsers, messageTimeout, showSharedChat, events } = settings;

    // Avisos del chat según la configuración: los desactivados sin mensaje no salen; con mensaje, sale el mensaje normal.
    const messages = useMemo(
        () => allMessages.map(message => applyChatEventSettings(message, events)).filter(message => message !== null),
        [allMessages, events]
    );

    const visibleMessages = useMemo(() => {
        // Sin los mensajes de los demás canales, los del propio no necesitan su logo.
        const ownMessages = showSharedChat
            ? messages
            : messages
                  .filter(({ source }) => !source || source.own)
                  .map(message => (message.source ? { ...message, source: undefined } : message));

        return ownMessages.filter(message => {
            const platformKey = message.platform ? getPlatformSettingKey(message.platform) : null;

            if (!platformKey) {
                return true;
            }

            if (!enableChats[platformKey]) {
                return false;
            }

            if (ignoreCommands[platformKey] && getMessageText(message).startsWith("!")) {
                return false;
            }

            const username = message.user.displayName?.toLowerCase();

            return !username || !ignoreUsers[platformKey].some(user => user.toLowerCase() === username);
        });
    }, [messages, showSharedChat, enableChats, ignoreCommands, ignoreUsers]);

    const decoratedMessages = useMemo(
        () => visibleMessages.map(message => decorateMessage(message, { emotes: getEmotes(message), parseLinks })),
        [visibleMessages, getEmotes, parseLinks]
    );

    const lifetime = messageTimeout * 1000;

    const chatMessages = useMemo(
        () => (lifetime > 0 ? decoratedMessages.filter(message => now - message.timestamp < lifetime) : decoratedMessages),
        [decoratedMessages, lifetime, now]
    );

    /*
     * En lugar de refrescar cada segundo, programamos un único
     * temporizador para el próximo mensaje que caduque.
     */
    useEffect(() => {
        if (lifetime <= 0 || chatMessages.length === 0) {
            return;
        }

        const nextExpiration = Math.min(...chatMessages.map(message => message.timestamp + lifetime));

        const timeout = window.setTimeout(() => setNow(Date.now()), Math.max(0, nextExpiration - Date.now()) + 10);

        return () => window.clearTimeout(timeout);
    }, [chatMessages, lifetime]);

    return {
        settings,
        messages: chatMessages,
        remove,
        removeByUserId,
        clear
    };
}
