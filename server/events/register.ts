// server/events/register.ts

import AlertService from "@/server/modules/alerts/services/AlertService";
import EventBus from "./ServerEventBus";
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
    amount: number;
    currency: string;
}>(
    ServerEventType.Donation,

    payload => {
        AlertService.handleDonation(payload.user, payload.amount, payload.currency);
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
    count: number;
}>(
    ServerEventType.GiftedSubscription,

    payload => {
        AlertService.handleSubscribeGift(payload.user, payload.count);
    }
);

EventBus.subscribe<{
    user: string;
    months?: number;
    tier?: string;
}>(
    ServerEventType.PrimeSubscription,

    payload => {
        AlertService.handleSubscribePrime(payload.user, payload);
    }
);
