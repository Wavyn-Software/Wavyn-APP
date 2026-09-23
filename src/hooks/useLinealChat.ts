// src/hooks/useLinealChat.ts

"use client";

import { useEffect, useMemo, useState } from "react";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useChatPersistent from "@/hooks/useChatPersistent";
import useLinealChatSettings from "@/hooks/useLinealChatSettings";

import SevenTVEmoteService from "@/services/7tv/SevenTVEmoteService";
import type { SevenTVEmote } from "@/services/7tv/SevenTVEmoteService";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import type { LinealChatOverlaySettings } from "@/shared/models/LinealChatOverlaySettings";

import { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

import useEvent from "@/core/events/useEvent";

const MAX_EMOTES_TYPES = 3;

function getPlatformSettingKey(platform: Platform): "Twitch" | "Kick" | "YouTube" | null {
    switch (platform) {
        case Platform.Twitch:
            return "Twitch";

        case Platform.Kick:
            return "Kick";

        case Platform.YouTube:
            return "YouTube";

        default:
            return null;
    }
}

export default function useLinealChat() {
    const { status } = useApplicationStatus();
    const { settings, updateFromServer } = useLinealChatSettings();

    const { messages, remove, removeByUserId, clear } = useChatPersistent();

    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (settings.messageTimeout <= 0) {
            return;
        }

        const interval = window.setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => {
            window.clearInterval(interval);
        };
    }, [settings.messageTimeout]);

    useEvent<LinealChatOverlaySettings>(MessageType.LinealChatSettingsUpdated, updatedSettings => {
        updateFromServer(updatedSettings);
    });

    const twitchUserId = status?.streamElements[Platform.Twitch]?.user?.id ?? null;

    const kickUserId = status?.streamElements[Platform.Kick]?.user?.id ?? null;

    const [twitch7TVEmotes, setTwitch7TVEmotes] = useState<Map<string, SevenTVEmote>>(new Map());

    const [kick7TVEmotes, setKick7TVEmotes] = useState<Map<string, SevenTVEmote>>(new Map());

    useEffect(() => {
        if (!settings.enableEmote["7TV"]) {
            setTwitch7TVEmotes(new Map());
            setKick7TVEmotes(new Map());

            return;
        }

        let active = true;

        const load = async () => {
            const [twitchEmotes, kickEmotes] = await Promise.all([
                twitchUserId
                    ? SevenTVEmoteService.load(Platform.Twitch, String(twitchUserId))
                    : Promise.resolve(new Map<string, SevenTVEmote>()),

                kickUserId
                    ? SevenTVEmoteService.load(Platform.Kick, String(kickUserId))
                    : Promise.resolve(new Map<string, SevenTVEmote>())
            ]);

            if (!active) {
                return;
            }

            setTwitch7TVEmotes(twitchEmotes);
            setKick7TVEmotes(kickEmotes);
        };

        void load();

        return () => {
            active = false;
        };
    }, [settings.enableEmote, twitchUserId, kickUserId]);

    /*
     * useChat solamente decide qué mensajes de la cache
     * quiere mostrar.
     */
    const visibleMessages = useMemo(() => {
        return messages.filter(message => {
            if (!message.platform) {
                return true;
            }

            const platformKey = getPlatformSettingKey(message.platform);

            if (!platformKey) {
                return true;
            }

            if (!settings.enableChats[platformKey]) {
                return false;
            }

            if (settings.ignoreCommands[platformKey]) {
                const text = message.fragments
                    ?.map(fragment => fragment.text ?? "")
                    .join("")
                    .trim();

                if (text?.startsWith("!")) {
                    return false;
                }
            }

            const ignoredUsers = settings.ignoreUsers[platformKey];

            const username = message.user.displayName?.toLowerCase();

            if (username && ignoredUsers.some(user => user.toLowerCase() === username)) {
                return false;
            }

            return true;
        });
    }, [messages, settings.enableChats, settings.ignoreCommands, settings.ignoreUsers]);

    /*
     * Añade los emotes 7TV únicamente para la
     * representación del WA-Chat.
     */
    const waMessages = useMemo(() => {
        const timeout = settings.messageTimeout;

        const timeoutMessages =
            timeout > 0 ? visibleMessages.filter(message => now - message.timestamp < timeout * 1000) : visibleMessages;

        if (!settings.enableEmote["7TV"]) {
            return timeoutMessages.map(message => ({
                ...message,
                isEmoteType: calculateIsEmoteType(message.fragments)
            }));
        }

        return timeoutMessages.map(message => {
            let emotes: Map<string, SevenTVEmote> | null = null;

            if (message.platform === Platform.Twitch) {
                emotes = twitch7TVEmotes;
            } else if (message.platform === Platform.Kick) {
                emotes = kick7TVEmotes;
            }

            if (!message.fragments?.length) {
                return {
                    ...message,
                    isEmoteType: false
                };
            }

            if (!emotes || emotes.size === 0) {
                return {
                    ...message,
                    isEmoteType: calculateIsEmoteType(message.fragments)
                };
            }

            const fragments: ChatMessage["fragments"] = [];

            for (const fragment of message.fragments) {
                if (fragment.type !== "text") {
                    fragments.push(fragment);
                    continue;
                }

                fragments.push(...parse7TVText(fragment.text, emotes));
            }

            return {
                ...message,
                fragments,
                isEmoteType: calculateIsEmoteType(fragments)
            };
        });
    }, [visibleMessages, settings.enableEmote, settings.messageTimeout, twitch7TVEmotes, kick7TVEmotes, now]);

    return {
        messages: waMessages,
        remove,
        removeByUserId,
        clear
    };
}

function calculateIsEmoteType(fragments: ChatMessage["fragments"]): boolean {
    if (!fragments?.length) {
        return false;
    }

    const fragmentsCleaned = fragments.filter(
        fragment => (fragment.type === "text" && fragment.text.trim() !== "") || fragment.type !== "text"
    );

    return (
        fragmentsCleaned.length <= MAX_EMOTES_TYPES &&
        fragmentsCleaned.length > 0 &&
        fragmentsCleaned.every(fragment => fragment.type === "emote")
    );
}

function parse7TVText(text: string, emotes: Map<string, SevenTVEmote>): NonNullable<ChatMessage["fragments"]> {
    const fragments: NonNullable<ChatMessage["fragments"]> = [];

    const tokenRegex = /\S+/g;

    let lastIndex = 0;

    /*
     * Primero procesamos el texto y detectamos
     * los emotes 7TV.
     */
    for (const match of text.matchAll(tokenRegex)) {
        const token = match[0];

        const index = match.index ?? 0;

        /*
         * Texto que hay antes del token.
         */
        if (index > lastIndex) {
            fragments.push({
                type: "text",
                text: text.slice(lastIndex, index)
            });
        }

        const emote = emotes.get(token.toLowerCase());

        if (emote) {
            fragments.push({
                type: "emote",
                id: `7tv:${emote.id}`,
                text: emote.name,
                imageUrl: emote.imageUrl
            });
        } else {
            /*
             * El token no es un emote.
             */
            fragments.push({
                type: "text",
                text: token
            });
        }

        lastIndex = index + token.length;
    }

    /*
     * Texto restante después del último token.
     */
    if (lastIndex < text.length) {
        fragments.push({
            type: "text",
            text: text.slice(lastIndex)
        });
    }

    /*
     * Ahora que ya hemos procesado TODOS los emotes,
     * juntamos los fragments de texto consecutivos.
     */
    const result: NonNullable<ChatMessage["fragments"]> = [];

    for (const fragment of fragments) {
        const previous = result[result.length - 1];

        if (fragment.type === "text" && previous?.type === "text") {
            previous.text += fragment.text;

            continue;
        }

        result.push(fragment);
    }

    return result;
}
