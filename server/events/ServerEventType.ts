// server/events/ServerEventType.ts
enum ServerEventType {
    Follow = "follow",
    Subscribe = "subscribe",
    Raid = "raid",
    Donation = "donation",
    Cheer = "cheer",
    SubscribeGifted = "subscribe-gifted",
    SubscribePrime = "subscribe-prime"
}

export default ServerEventType;
