// src/types/events.ts
export enum EventType {
    Follow = "follow",

    Subscribe = "subscribe",

    Resubscribe = "resubscribe",

    GiftSub = "gift-sub",

    Raid = "raid",

    Cheer = "cheer",

    Donation = "donation",

    Redemption = "redemption",

    SceneChanged = "scene-changed",

    MusicChanged = "music-changed",

    Timer = "timer",

    Custom = "custom"
}

export interface StreamEvent<T = unknown> {
    type: EventType;

    data: T;

    timestamp: number;
}
