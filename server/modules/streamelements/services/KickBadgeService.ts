// server/modules/streamelements/services/KickBadgeService.ts

import { access } from "node:fs/promises";
import path from "node:path";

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

interface BadgeData {
    set_id?: string;
    id?: string;
    type?: string;
    sort_order?: number;
}

class KickBadgeService {
    private readonly channelCache = new Map<string, string>();

    private readonly badgeCache = new Map<string, KickIdentity>();

    private readonly globalBadgeBaseUrl = "https://cpwemotes.co.uk/kick/kickBadges";

    // private readonly globalBadgeBaseUrl = "https://www.kickdatabase.com/kickBadges";

    private readonly publicBadgePath = path.join(process.cwd(), "public", "badges", "kick");

    private async getLocalBadgeUrl(badgeId: string): Promise<string | undefined> {
        const filePath = path.join(this.publicBadgePath, `${badgeId}.svg`);

        try {
            await access(filePath);

            return `/badges/kick/${encodeURIComponent(badgeId)}.svg`;
        } catch {
            return undefined;
        }
    }

    private async getBadgeImageUrl(badgeId: string): Promise<string> {
        const localUrl = await this.getLocalBadgeUrl(badgeId);

        if (localUrl) {
            return localUrl;
        }

        return `${this.globalBadgeBaseUrl}/${encodeURIComponent(badgeId)}.svg`;
    }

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

    async resolveAll(
        channelSlug: string,
        userId: string,
        badges?: Array<{ set_id?: string; id?: string }>
    ): Promise<ChatBadge[]> {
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
            if (Number(badge.metadata?.level ?? 0) <= 1) continue;

            const id =
                badge.name === "level" && badge.metadata?.level !== undefined ? `level:${badge.metadata.level}` : badge.name;
            const localImageUrl = await this.getLocalBadgeUrl(id);

            resolvedBadges.push({
                id,
                imageUrl: localImageUrl ?? badge.image_url
            });
        }

        const badgeList: BadgeData[] = badges?.length ? badges : (identity.badges ?? []);

        /*
         * Después badges normales
         */
        for (const badge of badgeList) {
            const id = (badge?.type ?? badge?.id)!;

            if (resolvedBadges.some(item => item.id === id)) {
                continue;
            }

            const imageUrl = await this.getBadgeImageUrl(id);

            resolvedBadges.push({
                id,
                imageUrl,
                sort_order: badge?.sort_order
            });
        }

        return resolvedBadges.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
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
