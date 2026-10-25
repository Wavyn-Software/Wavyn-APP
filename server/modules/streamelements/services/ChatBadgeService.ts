// server/modules/streamelements/services/ChatBadgeService.ts

import { Platform } from "@/shared/platform/Platform";

import KickBadgeService from "./KickBadgeService";
import TwitchBadgeService from "./TwitchBadgeService";

export interface ChatBadge {
    id: string;
    imageUrl?: string;
    sort_order?: number;
}

class ChatBadgeService {
    async resolveAll(
        platform: Platform,
        broadcasterId: string,
        badges: Array<{
            set_id?: string;
            id?: string;
        }>,
        userId?: string
    ): Promise<ChatBadge[]> {
        switch (platform) {
            case Platform.Twitch:
                return TwitchBadgeService.resolveAll(
                    broadcasterId,
                    badges
                        .filter(badge => badge.set_id !== undefined && badge.id !== undefined)
                        .map(badge => ({ set_id: badge.set_id!, id: badge.id! }))
                );

            case Platform.Kick:
                return userId ? KickBadgeService.resolveAll(broadcasterId, userId, badges) : [];

            default:
                return [];
        }
    }
}

export default new ChatBadgeService();
