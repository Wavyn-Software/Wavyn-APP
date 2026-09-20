// server/modules/streamelements/services/ChatBadgeService.ts

import { Platform } from "@/shared/platform/Platform";

import KickBadgeService from "./KickBadgeService";

import TwitchBadgeService from "./TwitchBadgeService";

// import YouTubeBadgeService from "./YouTubeBadgeService";

export const MAX_EMOTES_TYPES = 3;

export interface ChatBadge {
    id: string;
    imageUrl?: string;
    sort_order?: number;
}

class ChatBadgeService {
    async resolve(platform: Platform, broadcasterId: string, setId: string, badgeId: string): Promise<ChatBadge> {
        switch (platform) {
            case Platform.Twitch:
                return TwitchBadgeService.resolve(broadcasterId, setId, badgeId);

            case Platform.Kick:
                return KickBadgeService.resolve(broadcasterId, setId, badgeId);

            // case Platform.YouTube:
            //     return YouTubeBadgeService.resolve(broadcasterId, setId, badgeId);

            default:
                return {
                    id: `${setId}:${badgeId}`
                };
        }
    }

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
                        .map(badge => ({
                            set_id: badge.set_id!,
                            id: badge.id!
                        }))
                );

            case Platform.Kick:
                if (!userId) {
                    return [];
                }

                return KickBadgeService.resolveAll(broadcasterId, userId, badges);

            default:
                return [];
        }
    }
}

export default new ChatBadgeService();
