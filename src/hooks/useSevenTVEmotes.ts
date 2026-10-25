// src/hooks/useSevenTVEmotes.ts

"use client";

import { useCallback, useEffect, useState } from "react";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import SevenTVEmoteService, { type SevenTVEmote } from "@/services/7tv/SevenTVEmoteService";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import { Platform } from "@/shared/platform/Platform";

type EmoteMap = Map<string, SevenTVEmote>;

const EMPTY: EmoteMap = new Map();

function loadEmotes(platform: Platform, userId: string | number | null): Promise<EmoteMap> {
    return userId ? SevenTVEmoteService.load(platform, String(userId)) : Promise.resolve(new Map());
}

/**
 * Carga los emotes 7TV de los canales conectados de Twitch y Kick
 * y devuelve una función para obtener los emotes de un mensaje.
 */
export default function useSevenTVEmotes(enabled = true) {
    const { status } = useApplicationStatus();

    const twitchUserId = status?.streamElements[Platform.Twitch]?.user?.id ?? null;
    const kickUserId = status?.streamElements[Platform.Kick]?.user?.id ?? null;

    const [emotes, setEmotes] = useState<{ twitch: EmoteMap; kick: EmoteMap }>({ twitch: EMPTY, kick: EMPTY });

    useEffect(() => {
        if (!enabled) {
            setEmotes({ twitch: EMPTY, kick: EMPTY });
            return;
        }

        let active = true;

        void Promise.all([loadEmotes(Platform.Twitch, twitchUserId), loadEmotes(Platform.Kick, kickUserId)]).then(
            ([twitch, kick]) => {
                if (active) {
                    setEmotes({ twitch, kick });
                }
            }
        );

        return () => {
            active = false;
        };
    }, [enabled, twitchUserId, kickUserId]);

    return useCallback(
        (message: ChatMessage): EmoteMap | null => {
            if (!enabled) {
                return null;
            }

            switch (message.platform) {
                case Platform.Twitch:
                    return emotes.twitch;
                case Platform.Kick:
                    return emotes.kick;
                default:
                    return null;
            }
        },
        [enabled, emotes]
    );
}
