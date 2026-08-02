// src/config/twitch.ts

const TwitchConfig = {
    clientId: process.env.TWITCH_CLIENT_ID ?? "",

    clientSecret: process.env.TWITCH_CLIENT_SECRET ?? "",

    redirectUri: process.env.TWITCH_REDIRECT_URI ?? "",

    scopes: ["user:read:email", "moderator:read:followers", "channel:read:subscriptions"],

    eventSub: {
        callback: process.env.TWITCH_EVENTSUB_CALLBACK ?? "",

        secret: process.env.TWITCH_EVENTSUB_SECRET ?? ""
    }
};

export default TwitchConfig;
