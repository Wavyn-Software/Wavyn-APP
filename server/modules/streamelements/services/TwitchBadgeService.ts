// server/modules/streamelements/services/TwitchBadgeService.ts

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

class TwitchBadgeService {
    private readonly globalBadges = new Map<string, TwitchBadgeVersion>();

    private readonly channelBadges = new Map<string, Map<string, TwitchBadgeVersion>>();

    private globalLoaded = false;

    async initializeGlobal(): Promise<void> {
        if (this.globalLoaded) {
            return;
        }

        try {
            const response = await fetch("https://api.ivr.fi/v2/twitch/badges/global");

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as TwitchBadgeSet[];

            for (const badgeSet of data) {
                for (const version of badgeSet.versions) {
                    this.globalBadges.set(`${badgeSet.set_id}:${version.id}`, version);
                }
            }

            this.globalLoaded = true;
        } catch (error) {
            console.error("[TwitchBadgeService] Failed to load global badges:", error);
        }
    }

    async loadChannelBadges(broadcasterId: string): Promise<void> {
        if (this.channelBadges.has(broadcasterId)) {
            return;
        }

        try {
            const response = await fetch(`https://api.ivr.fi/v2/twitch/badges/channel?id=${encodeURIComponent(broadcasterId)}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as TwitchBadgeSet[];

            const badges = new Map<string, TwitchBadgeVersion>();

            for (const badgeSet of data) {
                for (const version of badgeSet.versions) {
                    badges.set(`${badgeSet.set_id}:${version.id}`, version);
                }
            }

            this.channelBadges.set(broadcasterId, badges);
        } catch (error) {
            console.error(`[TwitchBadgeService] Failed to load channel badges for ${broadcasterId}:`, error);
        }
    }

    async resolveAll(
        broadcasterId: string,
        badges: Array<{
            set_id: string;
            id: string;
        }>
    ): Promise<ChatBadge[]> {
        await this.initializeGlobal();

        await this.loadChannelBadges(broadcasterId);

        const channelBadges = this.channelBadges.get(broadcasterId);

        return badges.map(badge => {
            const key = `${badge.set_id}:${badge.id}`;

            const resolvedBadge = channelBadges?.get(key) ?? this.globalBadges.get(key);

            return {
                id: key,
                imageUrl: resolvedBadge?.image_url_2x
            };
        });
    }

    async resolve(broadcasterId: string, setId: string, badgeId: string): Promise<ChatBadge> {
        const badges = await this.resolveAll(broadcasterId, [
            {
                set_id: setId,
                id: badgeId
            }
        ]);

        return (
            badges[0] ?? {
                id: `${setId}:${badgeId}`
            }
        );
    }
}

export default new TwitchBadgeService();
