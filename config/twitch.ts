// config/twitch.ts

const TwitchConfig = {
    /** API de Twitch (Helix): moderación, mensajes y mensajes fijados. */
    api: "https://api.twitch.tv/helix",

    /** Badges globales y de canal (API de ivr.fi). */
    badgesApi: "https://api.ivr.fi/v2/twitch/badges",

    /** Imágenes de los emotes: `${emotesCdn}/${id}/default/dark/3.0`. */
    emotesCdn: "https://static-cdn.jtvnw.net/emoticons/v2"
};

export default TwitchConfig;
