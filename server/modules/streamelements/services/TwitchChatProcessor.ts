// server/modules/streamelements/services/TwitchChatProcessor.ts

import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import { Platform } from "@/shared/platform/Platform";

import ChatBadgeService, { MAX_EMOTES_TYPES } from "./ChatBadgeService";

class TwitchChatProcessor {
    async process(data: any) {
        console.log("[TwitchChatProcessor] Processing data:", data.badges);

        const badges = await ChatBadgeService.resolveAll(Platform.Twitch, data.broadcaster_user_id, data.badges ?? []);

        const fragments: ChatMessage["fragments"] = data.message.fragments.map((fragment: any) => {
            if (fragment.type === "emote" && fragment.emote?.id) {
                return {
                    type: "emote",
                    text: fragment.text,
                    imageUrl: `https://static-cdn.jtvnw.net/emoticons/v2/${fragment.emote.id}/default/dark/3.0`
                };
            }

            return {
                type: fragment.type,
                text: fragment.text
            };
        });

        const fragmentsCleaned: ChatMessage["fragments"] = fragments?.filter(
            fragment => (fragment.type === "text" && fragment.text.trim() !== "") || fragment.type !== "text"
        );

        const isEmoteType =
            fragmentsCleaned &&
            fragmentsCleaned.length <= MAX_EMOTES_TYPES &&
            fragmentsCleaned.every(fragment => fragment.type === "emote");

        const message: ChatMessage = {
            id: data.message_id,

            platform: Platform.Twitch,

            user: {
                id: String(data.chatter_user_id),
                username: data.chatter_user_login,
                displayName: data.chatter_user_name,
                color: data.color
            },

            timestamp: Date.now(),

            badges,

            isBroadcaster: data.badges?.some((badge: any) => badge.set_id === "broadcaster") ?? false,

            fragments,

            isEmoteType
        };

        ChatHandler.message(message);
    }
}

export default new TwitchChatProcessor();
