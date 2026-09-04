// server/modules/streamelements/services/StreamElementsChatProcessor.ts

import type { ChatMessage } from "@/shared/models/ChatMessage";
import type { Platform } from "@/shared/platform/Platform";

import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";

interface StreamElementsChatFragment {
    type: "text" | "emote" | "mention" | "link";

    text: string;

    emote?: {
        id?: string;
        name?: string;
        url?: string;
    } | null;

    mention?: {
        user_id?: string;
        user_login?: string;
        user_name?: string;
    } | null;
}

interface StreamElementsChatBadge {
    set_id: string;
    id: string;
    info?: string;
}

interface StreamElementsChatMessage {
    broadcaster_user_id: string;
    broadcaster_user_login: string;
    broadcaster_user_name: string;

    source_broadcaster_user_id?: string;

    chatter_user_id: string;
    chatter_user_login: string;
    chatter_user_name: string;

    message_id: string;

    color?: string;

    message: {
        text: string;

        fragments: StreamElementsChatFragment[];
    };

    cheer?: {
        bits?: number;
    } | null;

    badges?: StreamElementsChatBadge[];

    message_type?: string;

    reply?: unknown;

    channel_points_custom_reward_id?: string | null;
}

class StreamElementsChatProcessor {
    process(platform: Platform, data: StreamElementsChatMessage) {
        const message: ChatMessage = {
            id: data.message_id,

            platform,

            user: {
                id: String(data.chatter_user_id),
                username: data.chatter_user_login,
                displayName: data.chatter_user_name,
                color: data.color
            },

            timestamp: Date.now(),

            badges: data.badges?.map(badge => ({
                id: `${badge.set_id}:${badge.id}`
            })),

            isBroadcaster: data.badges?.some(badge => badge.set_id === "broadcaster"),

            fragments: data.message.fragments.map(fragment => {
                switch (fragment.type) {
                    case "emote":
                        return {
                            type: "emote" as const,
                            text: fragment.text,
                            imageUrl: fragment.emote?.url
                        };

                    case "mention":
                        return {
                            type: "mention" as const,
                            text: fragment.text
                        };

                    case "link":
                        return {
                            type: "link" as const,
                            text: fragment.text
                        };

                    default:
                        return {
                            type: "text" as const,
                            text: fragment.text
                        };
                }
            })
        };

        ChatHandler.message(message);
    }
}

export default new StreamElementsChatProcessor();
