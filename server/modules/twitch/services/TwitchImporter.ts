// server/modules/twitch/services/TwitchImporter.ts

import TwitchImportRepository from "@/server/modules/streamelements/repositories/ExternalEventRepository";
import ExternalSyncRepository from "@/server/modules/streamelements/repositories/ExternalSyncRepository";
import SettingsRepository from "@/server/repositories/SettingsRepository";

import AlertService from "@/server/modules/alerts/services/AlertService";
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

        getEventId: (item: T) => string,

        createAlert: (item: T) => void
    ): ImportResult {
        const lastEventId = ExternalSyncRepository.get(provider, type);

        let imported = 0;

        let skipped = 0;

        for (const item of items) {
            const eventId = getEventId(item);

            /*
             * Hemos llegado al último evento sincronizado.
             * No hace falta seguir recorriendo.
             */
            if (eventId === lastEventId) {
                break;
            }

            /*
             * Protección extra por si el estado de sincronización
             * se pierde o el proveedor devuelve eventos repetidos.
             */
            if (TwitchImportRepository.exists(provider, type, eventId)) {
                skipped++;

                continue;
            }

            createAlert(item);

            TwitchImportRepository.create(provider, type, eventId);

            imported++;
        }

        /*
         * Guardamos el evento más reciente recibido.
         */
        if (items.length > 0) {
            ExternalSyncRepository.set(provider, type, getEventId(items[0]));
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

            follower => this.createFollowEventId(follower),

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

            subscription => this.createSubscriptionEventId(subscription),

            subscription => {
                AlertService.handleSubscribe(subscription.user_name, {
                    tier: subscription.tier
                });
            }
        );
    }

    private createFollowEventId(follower: {
        user_id: string;

        followed_at: string;
    }) {
        return `${follower.user_id}:${follower.followed_at}`;
    }

    private createSubscriptionEventId(subscription: {
        user_id: string;

        tier: string;
    }) {
        return `${subscription.user_id}:${subscription.tier}`;
    }
}

export default new TwitchImporter();
