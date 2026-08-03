// config/streamElements.ts

const StreamElementsConfig = {
    api: "https://api.streamelements.com/kappa/v2",

    oauth: {
        authorizeUrl: "https://api.streamelements.com/oauth2/authorize",

        tokenUrl: "https://api.streamelements.com/oauth2/token",

        clientId: process.env.STREAMELEMENTS_CLIENT_ID!,

        clientSecret: process.env.STREAMELEMENTS_CLIENT_SECRET!,

        redirectUri: process.env.STREAMELEMENTS_REDIRECT_URI!,

        scopes: ["activities:read"]
    }
};

export default StreamElementsConfig;
