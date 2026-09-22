// src/hooks/useWaChat.ts

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useApplicationStatus from "@/hooks/useApplicationStatus";
import useWaChatSettings from "@/hooks/useWaChatSettings";

import SevenTVEmoteService from "@/services/7tv/SevenTVEmoteService";
import type { SevenTVEmote } from "@/services/7tv/SevenTVEmoteService";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import type { WaChatOverlaySettings } from "@/shared/models/WaChatOverlaySettings";

import { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

const MAX_EMOTES_TYPES = 3;

type StreamElementsModerationEvent =
    | {
          type: "delete-message";
          messageId: string;
          broadcast: string;
          platform: Platform;
      }
    | {
          type: "delete-messages";
          userId: string;
          broadcast: string;
          platform: Platform;
      };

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

export default function useWaChat() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    const { status } = useApplicationStatus();
    const { settings, updateFromServer } = useWaChatSettings();

    /*
     * useWaChat tiene su propia instancia de useWaChatSettings().
     *
     * Por eso debemos escuchar aquí también el evento que envía
     * el panel cuando guarda la configuración.
     */
    useEvent<WaChatOverlaySettings>(MessageType.WaChatSettingsUpdated, updatedSettings => {
        updateFromServer(updatedSettings);
    });

    const twitchBroadcast = status?.streamElements[Platform.Twitch]?.user?.login ?? null;

    const kickBroadcast = status?.streamElements[Platform.Kick]?.user?.login ?? null;

    const youtubeBroadcast = status?.streamElements[Platform.YouTube]?.user?.login ?? null;

    const twitchUserId = status?.streamElements[Platform.Twitch]?.user?.id ?? null;

    const kickUserId = status?.streamElements[Platform.Kick]?.user?.id ?? null;

    const broadcasters = useMemo(
        () => ({
            [Platform.Twitch]: twitchBroadcast,
            [Platform.Kick]: kickBroadcast,
            [Platform.YouTube]: youtubeBroadcast
        }),
        [twitchBroadcast, kickBroadcast, youtubeBroadcast]
    );

    const [twitch7TVEmotes, setTwitch7TVEmotes] = useState<Map<string, SevenTVEmote>>(new Map());

    const [kick7TVEmotes, setKick7TVEmotes] = useState<Map<string, SevenTVEmote>>(new Map());

    /*
     * Carga los emotes de 7TV solamente cuando están activados.
     */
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

    useEffect(() => {
        setMessages(current =>
            current.filter(message => {
                if (!message.platform) {
                    return true;
                }

                const platformKey = getPlatformSettingKey(message.platform);

                if (!platformKey) {
                    return true;
                }

                return settings.enableChats[platformKey];
            })
        );
    }, [settings.enableChats]);

    useEvent<ChatMessage>(MessageType.ChatMessage, message => {
        if (message.platform) {
            const platformKey = getPlatformSettingKey(message.platform);

            if (platformKey && !settings.enableChats[platformKey]) {
                return;
            }
        }

        setMessages(current => [...current, message]);
    });

    const remove = useCallback((id: string) => {
        setMessages(current => current.filter(message => message.id !== id));
    }, []);

    const removeByUserId = useCallback((userId: string) => {
        setMessages(current => current.filter(message => message.user.id !== userId));
    }, []);

    const clear = useCallback(() => {
        setMessages([]);
    }, []);

    const handleModeration = useCallback(
        (event: StreamElementsModerationEvent) => {
            console.log("[useWaChat] StreamElementsModeration recibido:", event);

            const configuredBroadcast = broadcasters[event.platform];

            if (!configuredBroadcast) {
                console.log("[useWaChat] Ignorado: no hay broadcast configurado para", event.platform);

                return;
            }

            if (event.broadcast !== configuredBroadcast) {
                console.log("[useWaChat] Ignorado: broadcast diferente", {
                    eventBroadcast: event.broadcast,
                    configuredBroadcast,
                    platform: event.platform
                });

                return;
            }

            console.log("[useWaChat] Moderación aceptada:", event);

            if (event.type === "delete-message") {
                console.log(`[useWaChat] Eliminando mensaje: ${event.messageId}`);

                remove(event.messageId);
                return;
            }

            if (event.type === "delete-messages") {
                console.log(`[useWaChat] Eliminando mensajes del usuario: ${event.userId}`);

                removeByUserId(event.userId);
            }
        },
        [broadcasters, remove, removeByUserId]
    );

    useEvent<StreamElementsModerationEvent>(MessageType.StreamElementsModeration, handleModeration);

    /*
     * Añade los emotes 7TV únicamente para la
     * representación del WA-Chat.
     *
     * Los mensajes originales de `messages` nunca
     * se modifican.
     */
    const waMessages = useMemo(() => {
        if (!settings.enableEmote["7TV"]) {
            /*
             * Aunque 7TV esté desactivado, calculamos igualmente
             * isEmoteType a partir de los emotes nativos.
             */
            return messages.map(message => ({
                ...message,
                isEmoteType: calculateIsEmoteType(message.fragments)
            }));
        }

        return messages.map(message => {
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
                /*
                 * Los emotes nativos, mentions y links
                 * no se modifican.
                 */
                if (fragment.type !== "text") {
                    fragments.push(fragment);
                    continue;
                }

                fragments.push(...parse7TVText(fragment.text, emotes));
            }

            /*
             * IMPORTANTE:
             *
             * El cálculo se hace DESPUÉS de añadir los
             * emotes 7TV.
             */
            const isEmoteType = calculateIsEmoteType(fragments);

            return {
                ...message,
                fragments,
                isEmoteType
            };
        });
    }, [messages, settings.enableEmote, twitch7TVEmotes, kick7TVEmotes]);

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
    const result: NonNullable<ChatMessage["fragments"]> = [];

    const tokenRegex = /\S+/g;

    let lastIndex = 0;

    for (const match of text.matchAll(tokenRegex)) {
        const token = match[0];
        const index = match.index ?? 0;

        if (index > lastIndex) {
            result.push({
                type: "text",
                text: text.slice(lastIndex, index)
            });
        }

        const emote = emotes.get(token.toLowerCase());

        if (!emote) {
            result.push({
                type: "text",
                text: token
            });
        } else {
            result.push({
                type: "emote",
                id: `7tv:${emote.id}`,
                text: emote.name,
                imageUrl: emote.imageUrl
            });
        }

        lastIndex = index + token.length;
    }

    if (lastIndex < text.length) {
        result.push({
            type: "text",
            text: text.slice(lastIndex)
        });
    }

    return result;
}
