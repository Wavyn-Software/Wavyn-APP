// src/hooks/useMultiChat.ts

"use client";

import { useEffect, useMemo, useState } from "react";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useChatPersistent from "@/hooks/useChatPersistent";
import useMultiChatSettings from "@/hooks/useMultiChatSettings";

import SevenTVEmoteService from "@/services/7tv/SevenTVEmoteService";
import type { SevenTVEmote } from "@/services/7tv/SevenTVEmoteService";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import type { MultiChatSettings } from "@/shared/models/MultiChatSettings";
import { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

import useEvent from "@/core/events/useEvent";

const MAX_EMOTES_TYPES = 3;

const EMOJI_REGEX =
    /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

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

export default function useMultiChat() {
    const { status } = useApplicationStatus();
    const { settings, updateFromServer } = useMultiChatSettings();
    const { messages, remove, removeByUserId, clear } = useChatPersistent();

    useEvent<MultiChatSettings>(MessageType.MultiChatSettingsUpdated, updatedSettings => {
        updateFromServer(updatedSettings);
    });

    const twitchUserId = status?.streamElements[Platform.Twitch]?.user?.id ?? null;
    const kickUserId = status?.streamElements[Platform.Kick]?.user?.id ?? null;

    const [twitch7TVEmotes, setTwitch7TVEmotes] = useState<Map<string, SevenTVEmote>>(new Map());
    const [kick7TVEmotes, setKick7TVEmotes] = useState<Map<string, SevenTVEmote>>(new Map());

    useEffect(() => {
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
    }, [twitchUserId, kickUserId]);

    /*
     * useMultiChat solamente decide qué mensajes de la cache
     * quiere mostrar.
     */
    const visibleMessages = useMemo(() => {
        return messages
            .filter(message => {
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

                return true;
            })
            .sort((a, b) => a.timestamp - b.timestamp);
    }, [messages, settings.enableChats]);

    /*
     * Añade los emotes 7TV y convierte los emojis Unicode
     * únicamente para la representación del Multi-Chat.
     *
     * Los mensajes originales de `messages` nunca se modifican.
     */
    const multiMessages = useMemo(() => {
        return visibleMessages.map(message => {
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

            const fragments: ChatMessage["fragments"] = [];

            for (const fragment of message.fragments) {
                /*
                 * Los emotes nativos, mentions y links
                 * no se modifican.
                 */
                if (fragment.type !== "text") {
                    fragments.push(fragment);
                    continue;
                }

                const sevenTVFragments = emotes
                    ? parse7TVText(fragment.text, emotes)
                    : [
                          {
                              type: "text" as const,
                              text: fragment.text
                          }
                      ];

                for (const parsedFragment of sevenTVFragments) {
                    if (parsedFragment.type !== "text") {
                        fragments.push(parsedFragment);
                        continue;
                    }

                    fragments.push(...parseEmojiText(parsedFragment.text));
                }
            }

            return {
                ...message,
                fragments,
                isEmoteType: calculateIsEmoteType(fragments)
            };
        });
    }, [visibleMessages, twitch7TVEmotes, kick7TVEmotes]);

    return {
        messages: multiMessages,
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

    for (const match of text.matchAll(tokenRegex)) {
        const token = match[0];
        const index = match.index ?? 0;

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
            fragments.push(...parseLinksText(token));
        }

        lastIndex = index + token.length;
    }

    if (lastIndex < text.length) {
        fragments.push({
            type: "text",
            text: text.slice(lastIndex)
        });
    }

    return mergeTextFragments(fragments);
}

function parseEmojiText(text: string): NonNullable<ChatMessage["fragments"]> {
    const fragments: NonNullable<ChatMessage["fragments"]> = [];
    let lastIndex = 0;

    for (const match of text.matchAll(EMOJI_REGEX)) {
        const emoji = match[0];
        const index = match.index ?? 0;

        if (index > lastIndex) {
            fragments.push({
                type: "text",
                text: text.slice(lastIndex, index)
            });
        }

        const codePoints = Array.from(emoji)
            .map(character => character.codePointAt(0)?.toString(16))
            .filter((codePoint): codePoint is string => Boolean(codePoint))
            .join("-");

        fragments.push({
            type: "emote",
            id: `emoji:${codePoints}`,
            text: emoji,
            imageUrl: `https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72/${codePoints}.png`
        });

        lastIndex = index + emoji.length;
    }

    if (lastIndex < text.length) {
        fragments.push({
            type: "text",
            text: text.slice(lastIndex)
        });
    }

    return mergeTextFragments(fragments);
}

function parseLinksText(text: string): NonNullable<ChatMessage["fragments"]> {
    const fragments: NonNullable<ChatMessage["fragments"]> = [];

    const URL_REGEX = /https?:\/\/[^\s<]+|www\.[^\s<]+/gi;

    let lastIndex = 0;

    for (const match of text.matchAll(URL_REGEX)) {
        const rawUrl = match[0];
        const index = match.index ?? 0;

        if (index > lastIndex) {
            fragments.push({
                type: "text",
                text: text.slice(lastIndex, index)
            });
        }

        // Quitamos puntuación que normalmente pertenece al texto
        // y no a la URL.
        const trailingMatch = rawUrl.match(/[.,!?;:)\]}]+$/);
        const url = trailingMatch ? rawUrl.slice(0, -trailingMatch[0].length) : rawUrl;

        const trailing = trailingMatch?.[0] ?? "";

        if (url) {
            fragments.push({
                type: "link",
                text: url,
                url: url.startsWith("www.") ? `https://${url}` : url
            });
        }

        if (trailing) {
            fragments.push({
                type: "text",
                text: trailing
            });
        }

        lastIndex = index + rawUrl.length;
    }

    if (lastIndex < text.length) {
        fragments.push({
            type: "text",
            text: text.slice(lastIndex)
        });
    }

    return fragments;
}

function mergeTextFragments(fragments: NonNullable<ChatMessage["fragments"]>): NonNullable<ChatMessage["fragments"]> {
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
