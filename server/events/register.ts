// server/events/register.ts

import AlertService from "@/server/modules/alerts/services/AlertService";
import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import EventBus from "./ServerEventBus";

import type { UserData } from "@/shared/models/UserData";
import type { Platform } from "@/shared/platform/Platform";

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
}>(
    StreamElementsEventType.Follow,

    payload => {
        AlertService.handleFollow(payload);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    months?: number;
    tier?: string;
    message?: string;
}>(
    StreamElementsEventType.Subscribe,

    payload => {
        AlertService.handleSubscribe(payload);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    viewers: number;
}>(
    StreamElementsEventType.Raid,

    payload => {
        AlertService.handleRaid(payload);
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
        AlertService.handleTip(payload);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    bits: number;
}>(
    StreamElementsEventType.Cheer,

    payload => {
        AlertService.handleCheer(payload);
    }
);

EventBus.subscribe<{
    platform: Platform;
    user: UserData;
    count: number;
}>(
    StreamElementsEventType.SubscribeGifted,

    payload => {
        AlertService.handleSubscribeGifted(payload);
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
        AlertService.handleSubscribePrime(payload);
    }
);
