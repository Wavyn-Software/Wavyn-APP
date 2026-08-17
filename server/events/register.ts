// server/events/register.ts

import AlertService from "@/server/modules/alerts/services/AlertService";
import StreamElementsEventType from "../modules/streamelements/StreamElementsEventType";
import EventBus from "./ServerEventBus";

import type { UserData } from "@/shared/models/UserData";
import type { Platform } from "@/shared/platform/Platform";

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
}>(
    StreamElementsEventType.Follow,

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
    StreamElementsEventType.Subscribe,

    payload => {
        AlertService.handleSubscribe(payload.platform, payload.user, payload);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    viewers: number;
}>(
    StreamElementsEventType.Raid,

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
    StreamElementsEventType.Tip,

    payload => {
        AlertService.handleTip(payload.platform, payload.user, payload.amount, payload.currency);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    bits: number;
}>(
    StreamElementsEventType.Cheer,

    payload => {
        AlertService.handleCheer(payload.platform, payload.user, payload.bits);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    count: number;
}>(
    StreamElementsEventType.SubscribeGifted,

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
    StreamElementsEventType.SubscribePrime,

    payload => {
        AlertService.handleSubscribePrime(payload.platform, payload.user, payload);
    }
);
