// server/services/TwitchEventSubService.ts

import TwitchApi from "./TwitchApi";

class TwitchEventSubService {
    async subscribe(
        type: string,

        version: string,

        condition: Record<string, string>
    ) {
        return TwitchApi.post("/eventsub/subscriptions", {
            type,

            version,

            condition,

            transport: {
                method: "webhook",

                callback: TwitchConfig.eventSub.callback,

                secret: TwitchConfig.eventSub.secret
            }
        });
    }

    async list() {
        return TwitchApi.get("/eventsub/subscriptions");
    }

    async remove(id: string) {
        return TwitchApi.delete(`/eventsub/subscriptions?id=${id}`);
    }

    async subscribeAll() {
        const broadcasterId = SettingsRepository.get("twitch.user_id");

        if (!broadcasterId) {
            throw new Error("No hay ninguna cuenta conectada.");
        }

        await this.subscribe("channel.follow", "2", {
            broadcaster_user_id: broadcasterId,
            moderator_user_id: broadcasterId
        });

        await this.subscribe("channel.subscribe", "1", {
            broadcaster_user_id: broadcasterId
        });

        await this.subscribe("channel.subscription.gift", "1", {
            broadcaster_user_id: broadcasterId
        });

        await this.subscribe("channel.cheer", "1", {
            broadcaster_user_id: broadcasterId
        });

        await this.subscribe("channel.raid", "1", {
            to_broadcaster_user_id: broadcasterId
        });
    }
}

export default new TwitchEventSubService();
