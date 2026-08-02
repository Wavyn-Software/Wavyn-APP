// server/services/TwitchImporter.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";
import TwitchImportRepository from "@/server/repositories/TwitchImportRepository";

import AlertService from "./AlertService";
import TwitchApi from "./TwitchApi";

interface ImportResult {
    total: number;

    imported: number;

    skipped: number;
}

class TwitchImporter {
    private importItems<T>(
        provider: string,

        type: string,

        items: readonly T[],

        getExternalId: (item: T) => string,

        createAlert: (item: T) => void
    ): ImportResult {
        let imported = 0;

        let skipped = 0;

        for (const item of items) {
            const externalId = getExternalId(item);

            if (TwitchImportRepository.exists(provider, type, externalId)) {
                skipped++;

                continue;
            }

            createAlert(item);

            TwitchImportRepository.create(provider, type, externalId);

            imported++;
        }

        return {
            total: items.length,

            imported,

            skipped
        };
    }

    async importFollowers() {
        const broadcasterId = SettingsRepository.get("twitch.user_id");

        if (!broadcasterId) {
            throw new Error("No hay ninguna cuenta de Twitch conectada.");
        }

        const followers = await TwitchApi.getFollowers(broadcasterId);

        return this.importItems(
            "twitch",

            "follow",

            followers.data,

            follower => follower.user_id,

            follower => {
                AlertService.handleFollow(follower.user_name);
            }
        );
    }

    async importSubscriptions() {
        const broadcasterId = SettingsRepository.get("twitch.user_id");

        if (!broadcasterId) {
            throw new Error("No hay ninguna cuenta de Twitch conectada.");
        }

        const subscriptions = await TwitchApi.getSubscriptions(broadcasterId);

        return this.importItems(
            "twitch",

            "subscription",

            subscriptions.data,

            subscription => subscription.user_id,

            subscription => {
                AlertService.handleSubscribe(subscription.user_name, {
                    tier: subscription.tier
                });
            }
        );
    }
}

export default new TwitchImporter();
