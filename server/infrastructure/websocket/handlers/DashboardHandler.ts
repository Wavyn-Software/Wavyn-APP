// server/websocket/handlers/DashboardHandler.ts

import EventBus from "@/server/events/ServerEventBus";

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";

import type { Platform } from "@/shared/platform/Platform";

class DashboardHandler {
    follow(platform: Platform, user: string) {
        EventBus.publish({
            type: StreamElementsEventType.Follow,

            payload: {
                platform,

                user
            }
        });
    }

    subscribe(platform: Platform, user: string, months: number, tier?: string) {
        EventBus.publish({
            type: StreamElementsEventType.Subscribe,

            payload: {
                platform,

                user,

                months,

                tier
            }
        });
    }

    raid(platform: Platform, user: string, viewers: number) {
        EventBus.publish({
            type: StreamElementsEventType.Raid,

            payload: {
                platform,

                user,

                viewers
            }
        });
    }

    tip(platform: Platform, user: string, amount: number, currency: string) {
        EventBus.publish({
            type: StreamElementsEventType.Tip,

            payload: {
                platform,

                user,

                amount,

                currency
            }
        });
    }

    cheer(platform: Platform, user: string, bits: number) {
        EventBus.publish({
            type: StreamElementsEventType.Cheer,

            payload: {
                platform,

                user,

                bits
            }
        });
    }

    giftedSubscription(platform: Platform, user: string, count: number) {
        EventBus.publish({
            type: StreamElementsEventType.SubscribeGifted,

            payload: {
                platform,

                user,

                count
            }
        });
    }

    primeSubscription(platform: Platform, user: string, months: number, tier?: string) {
        EventBus.publish({
            type: StreamElementsEventType.SubscribePrime,

            payload: {
                platform,

                user,

                months,

                tier
            }
        });
    }
}

export default new DashboardHandler();
