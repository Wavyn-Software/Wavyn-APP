// server/websocket/handlers/DashboardHandler.ts

import EventBus from "@/server/events/ServerEventBus";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";

import type { Platform } from "@/shared/platform/Platform";

interface FollowData {
    platform: Platform;
    user: string;
}

interface SubscribeData {
    platform: Platform;
    user: string;
    months: number;
    tier?: string;
    message?: string;
}

interface RaidData {
    platform: Platform;
    user: string;
    viewers: number;
}

interface TipData {
    platform: Platform;
    user: string;
    amount: number;
    currency: string;
    message?: string;
}

interface CheerData {
    platform: Platform;
    user: string;
    bits: number;
    message?: string;
}

interface SubscribeGiftedData {
    platform: Platform;
    user: string;
    count: number;
}

class DashboardHandler {
    follow(data: FollowData) {
        EventBus.publish({
            type: StreamElementsEventType.Follow,

            payload: {
                platform: data.platform,

                user: data.user
            }
        });
    }

    subscribe(data: SubscribeData) {
        EventBus.publish({
            type: StreamElementsEventType.Subscribe,

            payload: {
                platform: data.platform,
                user: data.user,
                months: data.months,
                tier: data.tier,
                message: data.message
            }
        });
    }

    raid(data: RaidData) {
        EventBus.publish({
            type: StreamElementsEventType.Raid,

            payload: {
                platform: data.platform,
                user: data.user,
                viewers: data.viewers
            }
        });
    }

    tip(data: TipData) {
        EventBus.publish({
            type: StreamElementsEventType.Tip,

            payload: {
                platform: data.platform,
                user: data.user,
                amount: data.amount,
                currency: data.currency,
                message: data.message
            }
        });
    }

    cheer(data: CheerData) {
        EventBus.publish({
            type: StreamElementsEventType.Cheer,

            payload: {
                platform: data.platform,
                user: data.user,
                bits: data.bits,
                message: data.message
            }
        });
    }

    SubscribeGifted(data: SubscribeGiftedData) {
        EventBus.publish({
            type: StreamElementsEventType.SubscribeGifted,

            payload: {
                platform: data.platform,

                user: data.user
            }
        });
    }

    SubscribePrime(data: SubscribeData) {
        EventBus.publish({
            type: StreamElementsEventType.SubscribePrime,

            payload: {
                platform: data.platform,

                user: data.user,

                months: data.months,

                tier: data.tier,

                message: data.message
            }
        });
    }
}

export default new DashboardHandler();
