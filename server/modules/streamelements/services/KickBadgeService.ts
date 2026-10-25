// server/modules/streamelements/services/KickBadgeService.ts

import { access } from "node:fs/promises";
import path from "node:path";

import AsyncCache from "@/server/cache/AsyncCache";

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

const GLOBAL_BADGE_BASE_URL = "https://cpwemotes.co.uk/kick/kickBadges";

const PUBLIC_BADGE_PATH = path.join(process.cwd(), "public", "badges", "kick");

async function fetchJson<T>(url: string): Promise<T> {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    return (await response.json()) as T;
}

class KickBadgeService {
    /** slug del canal → id del canal. */
    private readonly channels = new AsyncCache<string | undefined>(
        async channelSlug => {
            try {
                const data = await fetchJson<KickChannelResponse>(
                    `https://kick.com/api/v2/channels/${encodeURIComponent(channelSlug)}`
                );

                return data.id ? String(data.id) : undefined;
            } catch (error) {
                console.error(`[KickBadgeService] Failed to resolve channel ${channelSlug}:`, error);

                return undefined;
            }
        },
        channelId => channelId !== undefined
    );

    /** `${channelId}:${userId}` → identidad del usuario en el canal. */
    private readonly identities = new AsyncCache<KickIdentity | undefined>(
        async key => {
            const [channelId, userId] = key.split(":");

            try {
                const result = await fetchJson<KickIdentityResponse>(
                    `https://kick.com/api/v2/channels/${channelId}/users/${encodeURIComponent(userId)}/identity`
                );

                return result.data?.identity;
            } catch (error) {
                console.error(`[KickBadgeService] Failed to load badges for ${userId}:`, error);

                return undefined;
            }
        },
        identity => identity !== undefined
    );

    /** id del badge → URL del SVG local, si existe en /public. */
    private readonly localBadges = new AsyncCache<string | undefined>(async badgeId => {
        try {
            await access(path.join(PUBLIC_BADGE_PATH, `${badgeId}.svg`));

            return `/badges/kick/${encodeURIComponent(badgeId)}.svg`;
        } catch {
            return undefined;
        }
    });

    private async getBadgeImageUrl(badgeId: string): Promise<string> {
        return (await this.localBadges.get(badgeId)) ?? `${GLOBAL_BADGE_BASE_URL}/${encodeURIComponent(badgeId)}.svg`;
    }

    async resolveAll(
        channelSlug: string,
        userId: string,
        badges?: Array<{ set_id?: string; id?: string }>
    ): Promise<ChatBadge[]> {
        const channelId = await this.channels.get(channelSlug);

        if (!channelId) {
            return [];
        }

        const identity = await this.identities.get(`${channelId}:${userId}`);

        if (!identity) {
            return [];
        }

        const resolvedBadges: ChatBadge[] = [];

        // Primero badges_v2
        for (const badge of identity.badges_v2 ?? []) {
            if (Number(badge.metadata?.level ?? 0) <= 1) continue;

            const id =
                badge.name === "level" && badge.metadata?.level !== undefined ? `level:${badge.metadata.level}` : badge.name;

            resolvedBadges.push({
                id,
                imageUrl: (await this.localBadges.get(id)) ?? badge.image_url
            });
        }

        // Después badges normales
        const badgeList: BadgeData[] = badges?.length ? badges : (identity.badges ?? []);

        for (const badge of badgeList) {
            const id = (badge?.type ?? badge?.id)!;

            if (resolvedBadges.some(item => item.id === id)) {
                continue;
            }

            resolvedBadges.push({
                id,
                imageUrl: await this.getBadgeImageUrl(id),
                sort_order: badge?.sort_order
            });
        }

        return resolvedBadges.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    }
}

export default new KickBadgeService();
