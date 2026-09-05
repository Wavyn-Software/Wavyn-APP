// server/modules/streamelements/services/KickChatProcessor.ts

import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import { Platform } from "@/shared/platform/Platform";

import ChatBadgeService, { MAX_EMOTES_TYPES } from "./ChatBadgeService";

class KickChatProcessor {
    async process(data: any) {
        const identity = data.sender?.identity;

        const userId = String(data.sender?.user_id);

        const channelSlug = data.sender?.channel_slug;

        const badges = await ChatBadgeService.resolveAll(Platform.Kick, channelSlug, identity?.badges ?? [], userId);

        const content = String(data.content ?? "");

        const fragments: ChatMessage["fragments"] = [];

        const emoteRegex = /\[emote:(\d+):([^\]]+)\]/g;

        let lastIndex = 0;

        for (const match of content.matchAll(emoteRegex)) {
            const matchIndex = match.index ?? 0;

            const emoteId = match[1];

            if (matchIndex > lastIndex) {
                fragments.push({
                    type: "text",
                    text: content.slice(lastIndex, matchIndex)
                });
            }

            fragments.push({
                type: "emote",
                id: emoteId,
                text: match[2],
                imageUrl: `https://files.kick.com/emotes/${emoteId}/fullsize`
            });

            lastIndex = matchIndex + match[0].length;
        }

        if (lastIndex < content.length) {
            fragments.push({
                type: "text",
                text: content.slice(lastIndex)
            });
        }

        const fragmentsCleaned: ChatMessage["fragments"] = fragments?.filter(
            fragment => (fragment.type === "text" && fragment.text.trim() !== "") || fragment.type !== "text"
        );

        const isEmoteType =
            fragmentsCleaned.length <= MAX_EMOTES_TYPES && fragmentsCleaned.every(fragment => fragment.type === "emote");

        const message: ChatMessage = {
            id: data.message_id,

            platform: Platform.Kick,

            user: {
                id: userId,
                username: data.sender.username,
                displayName: data.sender.username,
                color: identity?.username_color,
                profileImageUrl: data.sender.profile_picture
            },

            timestamp: data.created_at ? new Date(data.created_at).getTime() : Date.now(),

            badges,

            isBroadcaster: identity?.badges?.some((badge: any) => badge.type === "broadcaster") ?? false,

            fragments,

            isEmoteType
        };

        ChatHandler.message(message);
    }
}

export default new KickChatProcessor();
