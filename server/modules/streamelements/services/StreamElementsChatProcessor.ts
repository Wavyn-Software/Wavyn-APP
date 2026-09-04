// server/modules/streamelements/services/StreamElementsChatProcessor.ts

import type { ChatMessage } from "@/shared/models/ChatMessage";
import type { Platform } from "@/shared/platform/Platform";

import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";

interface StreamElementsChatMessage {
    message_id: string;

    broadcaster: {
        user_id: number;
        username: string;
        is_verified?: boolean;
        profile_picture?: string;
        channel_id?: number;
        channel_slug?: string;
    };

    sender: {
        user_id: number;
        username: string;
        is_verified?: boolean;
        profile_picture?: string;
        channel_id?: number;
        channel_slug?: string;
    };

    content: string;

    emotes?:
        | {
              id: string;
              name?: string;
              start?: number;
              end?: number;
              url?: string;
          }[]
        | null;
}

class StreamElementsChatProcessor {
    process(platform: Platform, data: StreamElementsChatMessage) {
        const message: ChatMessage = {
            id: data.message_id,

            platform,

            user: {
                id: String(data.sender.user_id),
                username: data.sender.username,
                displayName: data.sender.username,
                profileImageUrl: data.sender.profile_picture
            },

            timestamp: Date.now(),

            fragments: [
                {
                    type: "text",
                    text: data.content
                }
            ]
        };

        ChatHandler.message(message);
    }
}

export default new StreamElementsChatProcessor();
