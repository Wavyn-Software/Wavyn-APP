// server/modules/streamelements/services/TwitchChatProcessor.ts

import TwitchConfig from "@/config/twitch";
import type { ChatMessage } from "@/shared/models/ChatMessage";

import { Platform } from "@/shared/platform/Platform";

import ChatBadgeService from "./ChatBadgeService";

class TwitchChatProcessor {
    async process(data: any): Promise<ChatMessage> {
        const badges = await ChatBadgeService.resolveAll(Platform.Twitch, data.broadcaster_user_id, data.badges ?? []);

        const fragments: ChatMessage["fragments"] = data.message.fragments.map((fragment: any) => {
            if (fragment.type === "emote" && fragment.emote?.id) {
                return {
                    type: "emote",
                    text: fragment.text,
                    imageUrl: `${TwitchConfig.emotesCdn}/${fragment.emote.id}/default/dark/3.0`
                };
            }

            return {
                type: fragment.type,
                text: fragment.text
            };
        });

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

            fragments
        };

        return message;
    }
}

export default new TwitchChatProcessor();
