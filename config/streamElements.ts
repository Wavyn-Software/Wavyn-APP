// config/streamElements.ts

const StreamElementsConfig = {
    clientId: process.env.STREAMELEMENTS_CLIENT_ID ?? "",

    clientSecret: process.env.STREAMELEMENTS_CLIENT_SECRET ?? "",

    redirectUri: process.env.STREAMELEMENTS_REDIRECT_URI ?? "",

    scopes: [
        // De momento igual que Twitch.
    ],

    api: "https://api.streamelements.com/kappa/v2"
};

export default StreamElementsConfig;
