// server/modules/streamelements/services/TwitchBadgeService.ts

import TwitchConfig from "@/config/twitch";
import AsyncCache from "@/server/core/AsyncCache";

import type { ChatBadge } from "./ChatBadgeService";

interface TwitchBadgeVersion {
    id: string;
    image_url_1x: string;
    image_url_2x: string;
    image_url_4x: string;
}

interface TwitchBadgeSet {
    set_id: string;
    versions: TwitchBadgeVersion[];
}

type BadgeMap = Map<string, TwitchBadgeVersion>;

const GLOBAL_KEY = "global";

async function loadBadges(url: string, label: string): Promise<BadgeMap | null> {
    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as TwitchBadgeSet[];

        const badges: BadgeMap = new Map();

        for (const badgeSet of data) {
            for (const version of badgeSet.versions) {
                badges.set(`${badgeSet.set_id}:${version.id}`, version);
            }
        }

        return badges;
    } catch (error) {
        console.error(`[TwitchBadgeService] Failed to load ${label} badges:`, error);

        return null;
    }
}

class TwitchBadgeService {
    private readonly badges = new AsyncCache<BadgeMap | null>(
        key =>
            key === GLOBAL_KEY
                ? loadBadges(`${TwitchConfig.badgesApi}/global`, "global")
                : loadBadges(`${TwitchConfig.badgesApi}/channel?id=${encodeURIComponent(key)}`, `channel ${key}`),
        badges => badges !== null
    );

    async resolveAll(broadcasterId: string, badges: Array<{ set_id: string; id: string }>): Promise<ChatBadge[]> {
        const [globalBadges, channelBadges] = await Promise.all([this.badges.get(GLOBAL_KEY), this.badges.get(broadcasterId)]);

        return badges.map(badge => {
            const key = `${badge.set_id}:${badge.id}`;

            return {
                id: key,
                imageUrl: (channelBadges?.get(key) ?? globalBadges?.get(key))?.image_url_2x
            };
        });
    }
}

export default new TwitchBadgeService();
