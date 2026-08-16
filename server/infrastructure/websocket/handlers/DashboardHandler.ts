// server/websocket/handlers/DashboardHandler.ts

import EventBus from "@/server/events/ServerEventBus";

import ServerEventType from "@/server/events/ServerEventType";

import type { Platform } from "@/shared/platform/Platform";

class DashboardHandler {
    follow(platform: Platform, user: string) {
        EventBus.publish({
            type: ServerEventType.Follow,

            payload: {
                platform,

                user
            }
        });
    }

    subscribe(platform: Platform, user: string, months: number, tier?: string) {
        EventBus.publish({
            type: ServerEventType.Subscribe,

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
            type: ServerEventType.Raid,

            payload: {
                platform,

                user,

                viewers
            }
        });
    }

    donation(platform: Platform, user: string, amount: number, currency: string) {
        EventBus.publish({
            type: ServerEventType.Donation,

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
            type: ServerEventType.Cheer,

            payload: {
                platform,

                user,

                bits
            }
        });
    }

    giftedSubscription(platform: Platform, user: string, count: number) {
        EventBus.publish({
            type: ServerEventType.SubscribeGifted,

            payload: {
                platform,

                user,

                count
            }
        });
    }

    primeSubscription(platform: Platform, user: string, months: number, tier?: string) {
        EventBus.publish({
            type: ServerEventType.SubscribePrime,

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
