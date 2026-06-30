export enum EventType {
    Follow = "follow",
    Subscribe = "subscribe",
    Raid = "raid",
    Cheer = "cheer",
    Donation = "donation",
    Scene = "scene",
    Music = "music"
}

export interface EventMessage {
    type: EventType;

    data: unknown;

    createdAt: number;
}
