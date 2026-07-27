// server/events/ServerEventType.ts
enum ServerEventType {
    Follow = "follow",

    Subscribe = "subscribe",

    Raid = "raid",

    Donation = "donation",

    Cheer = "cheer",

    GiftedSubscription = "subscribe-gifted",

    PrimeSubscription = "subscribe-prime"
}

export default ServerEventType;
