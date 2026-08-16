// server/events/register.ts

import AlertService from "@/server/modules/alerts/services/AlertService";
import EventBus from "./ServerEventBus";
import ServerEventType from "./ServerEventType";

import type { UserData } from "@/shared/models/UserData";
import type { Platform } from "@/shared/platform/Platform";

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
}>(
    ServerEventType.Follow,

    payload => {
        AlertService.handleFollow(payload.platform, payload.user);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    months?: number;
    tier?: string;
}>(
    ServerEventType.Subscribe,

    payload => {
        AlertService.handleSubscribe(payload.platform, payload.user, payload);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    viewers: number;
}>(
    ServerEventType.Raid,

    payload => {
        AlertService.handleRaid(payload.platform, payload.user, payload.viewers);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    amount: number;
    currency: string;
}>(
    ServerEventType.Donation,

    payload => {
        AlertService.handleDonation(payload.platform, payload.user, payload.amount, payload.currency);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    bits: number;
}>(
    ServerEventType.Cheer,

    payload => {
        AlertService.handleCheer(payload.platform, payload.user, payload.bits);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    count: number;
}>(
    ServerEventType.SubscribeGifted,

    payload => {
        AlertService.handleSubscribeGifted(payload.platform, payload.user, payload.count);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    months?: number;
    tier?: string;
}>(
    ServerEventType.SubscribePrime,

    payload => {
        AlertService.handleSubscribePrime(payload.platform, payload.user, payload);
    }
);
