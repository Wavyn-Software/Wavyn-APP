// server/modules/streamelements/services/TwitchChatProcessor.ts

import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import { Platform } from "@/shared/platform/Platform";

import ChatBadgeService from "./ChatBadgeService";

class TwitchChatProcessor {
    async process(data: any) {
        const badges = await ChatBadgeService.resolveAll(Platform.Twitch, data.broadcaster_user_id, data.badges ?? []);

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

            fragments: data.message.fragments.map((fragment: any) => ({
                type: fragment.type,
                text: fragment.text,
                imageUrl: fragment.emote?.url
            }))
        };

        ChatHandler.message(message);
    }
}

export default new TwitchChatProcessor();
