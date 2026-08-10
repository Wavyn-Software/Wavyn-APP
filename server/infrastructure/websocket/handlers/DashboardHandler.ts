// server/websocket/handlers/DashboardHandler.ts
import EventBus from "@/server/events/ServerEventBus";
import ServerEventType from "@/server/events/ServerEventType";

class DashboardHandler {
    follow(user: string) {
        EventBus.publish({
            type: ServerEventType.Follow,
            payload: {
                user
            }
        });
    }

    subscribe(user: string, months: number, tier?: string) {
        EventBus.publish({
            type: ServerEventType.Subscribe,
            payload: {
                user,
                months,
                tier
            }
        });
    }

    raid(user: string, viewers: number) {
        EventBus.publish({
            type: ServerEventType.Raid,
            payload: {
                user,
                viewers
            }
        });
    }

    donation(user: string, amount: number) {
        EventBus.publish({
            type: ServerEventType.Donation,
            payload: {
                user,
                amount
            }
        });
    }

    cheer(user: string, bits: number) {
        EventBus.publish({
            type: ServerEventType.Cheer,
            payload: {
                user,
                bits
            }
        });
    }

    giftedSubscription(user: string, count: number) {
        EventBus.publish({
            type: ServerEventType.GiftedSubscription,
            payload: {
                user,
                count
            }
        });
    }

    primeSubscription(user: string, months: number, tier?: string) {
        EventBus.publish({
            type: ServerEventType.PrimeSubscription,
            payload: {
                user,
                months,
                tier
            }
        });
    }
}

export default new DashboardHandler();
