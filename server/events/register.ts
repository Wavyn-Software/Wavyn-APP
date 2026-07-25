import EventBus from "./ServerEventBus";
import AlertService from "@/server/services/AlertService";
import ServerEventType from "./ServerEventType";

EventBus.subscribe<{
    user: string;
}>(
    ServerEventType.Follow,

    payload => {
        AlertService.handleFollow(payload.user);
    }
);

EventBus.subscribe<{
    user: string;
    months?: number;
    tier?: string;
    isPrime?: boolean;
    isGifted?: boolean;
    isResub?: boolean;
}>(
    ServerEventType.Subscribe,

    payload => {
        AlertService.handleSubscribe(payload.user, payload);
    }
);

EventBus.subscribe<{
    user: string;
    viewers: number;
}>(
    ServerEventType.Raid,

    payload => {
        AlertService.handleRaid(payload.user, payload.viewers);
    }
);

EventBus.subscribe<{
    user: string;
    amount: string;
}>(
    ServerEventType.Donation,

    payload => {
        AlertService.handleDonation(payload.user, payload.amount);
    }
);

EventBus.subscribe<{
    user: string;
    bits: number;
}>(
    ServerEventType.Cheer,

    payload => {
        AlertService.handleCheer(payload.user, payload.bits);
    }
);

EventBus.subscribe<{
    user: string;
    months?: number;
    tier?: string;
}>(
    ServerEventType.GiftedSubscription,

    payload => {
        AlertService.handleSubscribe(payload.user, {
            months: payload.months ?? 1,
            tier: payload.tier ?? "1",
            isGifted: true,
            isPrime: false,
            isResub: false
        });
    }
);
