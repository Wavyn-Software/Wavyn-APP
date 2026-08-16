// server/events/ServerEventType.ts
enum ServerEventType {
    Follow = "follow",
    Subscribe = "subscribe",
    Raid = "raid",
    Tip = "tip",
    Cheer = "cheer",
    SubscribeGifted = "subscribe-gifted",
    SubscribePrime = "subscribe-prime"
}

export default ServerEventType;
