// server/modules/streamelements/services/TwitchChatProcessor.ts

import TwitchConfig from "@/config/twitch";
import type { ChatMessage } from "@/shared/models/ChatMessage";

import { Platform } from "@/shared/platform/Platform";

import ChatBadgeService from "./ChatBadgeService";
import TwitchChannelService from "./TwitchChannelService";

/**
 * Canal de origen en un chat compartido. Twitch rellena `source_broadcaster_*`
 * solo durante una sesión de chat compartido (y es null en el resto de casos).
 */
async function resolveSource(data: any): Promise<ChatMessage["source"]> {
    const id = data.source_broadcaster_user_id;

    if (!id) {
        return undefined;
    }

    return {
        id: String(id),
        login: data.source_broadcaster_user_login ?? "",
        displayName: data.source_broadcaster_user_name ?? data.source_broadcaster_user_login ?? "",
        profileImageUrl: (await TwitchChannelService.getProfileImage(String(id))) ?? undefined
    };
}

class TwitchChatProcessor {
    async process(data: any): Promise<ChatMessage> {
        const [badges, source] = await Promise.all([
            ChatBadgeService.resolveAll(Platform.Twitch, data.broadcaster_user_id, data.badges ?? []),
            resolveSource(data)
        ]);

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

            fragments,

            // Mensaje con bits: el Multi Chat lo destaca como el chat de Twitch.
            ...(Number(data.cheer?.bits) > 0
                ? {
                      event: {
                          kind: "bits" as const,
                          text: `${data.chatter_user_name ?? data.chatter_user_login} ha enviado ${Number(data.cheer.bits).toLocaleString("es-ES")} bits`,
                          amount: Number(data.cheer.bits)
                      }
                  }
                : {}),

            ...(source ? { source } : {})
        };

        return message;
    }
}

export default new TwitchChatProcessor();
