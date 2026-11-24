// src/hooks/useMultiChat.ts

"use client";

import { useMemo } from "react";

import useEvent from "@/core/events/useEvent";
import useChatPersistent from "@/hooks/useChatPersistent";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import useSevenTVEmotes from "@/hooks/useSevenTVEmotes";

import { decorateMessage, getPlatformSettingKey } from "@/lib/chat/fragments";

import type { MultiChatSettings } from "@/shared/models/MultiChatSettings";
import { MessageType } from "@/shared/socket/MessageType";

export default function useMultiChat() {
    const { settings, updateFromServer } = useOverlaySettingsOf("multi-chat");
    // El Multi Chat también muestra los avisos del chat (suscripciones, bits, KICKs, canjes...).
    const { messages, remove, removeByUserId, clear } = useChatPersistent({ includeSystem: true });

    const getEmotes = useSevenTVEmotes();

    useEvent<MultiChatSettings>(MessageType.MultiChatSettingsUpdated, updateFromServer);

    const { enableChats } = settings;

    /*
     * useMultiChat solamente decide qué mensajes de la cache
     * quiere mostrar, en orden cronológico.
     */
    const multiMessages = useMemo(() => {
        return messages
            .filter(message => {
                const platformKey = message.platform ? getPlatformSettingKey(message.platform) : null;

                return !platformKey || enableChats[platformKey];
            })
            .sort((a, b) => a.timestamp - b.timestamp)
            .map(message => decorateMessage(message, { emotes: getEmotes(message), parseLinks: true }));
    }, [messages, enableChats, getEmotes]);

    return {
        messages: multiMessages,
        remove,
        removeByUserId,
        clear
    };
}
