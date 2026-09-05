// server/modules/streamelements/services/KickBadgeService.ts

import type { ChatBadge } from "./ChatBadgeService";

interface KickBadge {
    type: string;
    text: string;
    active: boolean;
    sort_order: number;
}

interface KickBadgeV2 {
    name: string;
    badge_type: string;
    image_url?: string;
    metadata?: Record<string, unknown>;
    selected?: boolean;
    sort_order?: number;
}

interface KickIdentity {
    badges?: KickBadge[];
    badges_v2?: KickBadgeV2[];
}

interface KickIdentityResponse {
    status?: {
        error: boolean;
        code: number;
        message: string;
    };

    data?: {
        identity?: KickIdentity;
    };
}

interface KickChannelResponse {
    id?: number;
}

class KickBadgeService {
    private channelCache = new Map<string, string>();

    private badgeCache = new Map<string, KickIdentity>();

    private readonly globalBadgeBaseUrl = "https://cpwemotes.co.uk/kick/kickBadges";

    private async getChannelId(channelSlug: string): Promise<string | undefined> {
        const cached = this.channelCache.get(channelSlug);

        if (cached) {
            return cached;
        }

        try {
            const response = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(channelSlug)}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as KickChannelResponse;

            if (!data.id) {
                return undefined;
            }

            const channelId = String(data.id);

            this.channelCache.set(channelSlug, channelId);

            return channelId;
        } catch (error) {
            console.error(`[KickBadgeService] Failed to resolve channel ${channelSlug}:`, error);

            return undefined;
        }
    }

    async resolveAll(channelSlug: string, userId: string): Promise<ChatBadge[]> {
        const broadcasterId = await this.getChannelId(channelSlug);

        if (!broadcasterId) {
            return [];
        }

        const cacheKey = `${broadcasterId}:${userId}`;

        let identity = this.badgeCache.get(cacheKey);

        if (!identity) {
            try {
                const url = `https://kick.com/api/v2/channels/${broadcasterId}/users/${encodeURIComponent(userId)}/identity`;

                const response = await fetch(url);

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const result = (await response.json()) as KickIdentityResponse;

                identity = result.data?.identity;

                if (!identity) {
                    return [];
                }

                this.badgeCache.set(cacheKey, identity);
            } catch (error) {
                console.error(`[KickBadgeService] Failed to load badges for ${userId}:`, error);

                return [];
            }
        }

        const resolvedBadges: ChatBadge[] = [];

        /*
         * Primero badges_v2
         */
        for (const badge of identity.badges_v2 ?? []) {
            const id =
                badge.name === "level" && badge.metadata?.level !== undefined ? `level:${badge.metadata.level}` : badge.name;

            resolvedBadges.push({
                id,
                imageUrl: badge.image_url
            });
        }

        /*
         * Después badges normales
         */
        for (const badge of identity.badges ?? []) {
            const id = badge.type;

            if (resolvedBadges.some(item => item.id === id)) {
                continue;
            }

            resolvedBadges.push({
                id,
                imageUrl: `${this.globalBadgeBaseUrl}/${encodeURIComponent(badge.type)}.svg`
            });
        }

        return resolvedBadges;
    }

    async resolve(channelSlug: string, userId: string, type: string, count?: number): Promise<ChatBadge> {
        const badges = await this.resolveAll(channelSlug, userId);

        const id = count !== undefined ? `${type}:${count}` : type;

        return (
            badges.find(badge => badge.id === id) ?? {
                id
            }
        );
    }
}

export default new KickBadgeService();
