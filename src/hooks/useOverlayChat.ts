// src/hooks/useOverlayChat.ts

"use client";

import { useEffect, useMemo, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useChatPersistent from "@/hooks/useChatPersistent";
import useSevenTVEmotes from "@/hooks/useSevenTVEmotes";

import { decorateMessage, getMessageText, getPlatformSettingKey, type ChatPlatformKey } from "@/lib/chat/fragments";

import type { MessageType } from "@/shared/socket/MessageType";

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
}

interface SettingsHookResult<T> {
    settings: T;
    updateFromServer: (settings: T) => void;
}

/**
 * Lógica compartida de los overlays Chat, WA-Chat y Lineal-Chat:
 * filtra los mensajes de la caché según los ajustes, aplica el
 * tiempo de vida y añade emotes 7TV y emojis.
 */
export default function useOverlayChat<T extends FilterableChatSettings>(
    { settings, updateFromServer }: SettingsHookResult<T>,
    settingsUpdatedType: MessageType
) {
    const { messages, remove, removeByUserId, clear } = useChatPersistent();
    const [now, setNow] = useState(() => Date.now());

    const getEmotes = useSevenTVEmotes(settings.enableEmote["7TV"]);

    useEvent<T>(settingsUpdatedType, updateFromServer);

    const { enableChats, ignoreCommands, ignoreUsers, messageTimeout } = settings;

    const visibleMessages = useMemo(() => {
        return messages.filter(message => {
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
    }, [messages, enableChats, ignoreCommands, ignoreUsers]);

    const decoratedMessages = useMemo(
        () => visibleMessages.map(message => decorateMessage(message, { emotes: getEmotes(message) })),
        [visibleMessages, getEmotes]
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
