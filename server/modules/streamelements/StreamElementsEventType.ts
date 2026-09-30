// server/modules/streamelements/StreamElementsEventType.ts
enum StreamElementsEventType {
    Follow = "follow",
    Subscribe = "subscribe",
    Raid = "raid",
    Tip = "tip",
    Cheer = "cheer",
    SubscribeGifted = "subscribe-gifted",
    SubscribePrime = "subscribe-prime",
    None = "none"
}

export default StreamElementsEventType;

export const EventsWithMessage = [
    StreamElementsEventType.Subscribe,
    StreamElementsEventType.Tip,
    StreamElementsEventType.Cheer,
    StreamElementsEventType.SubscribePrime
];
