// config/youtube.ts

import BackendConfig from "./backend";

const YouTubeConfig = {
    /** API de datos de YouTube (v3): mensajes del chat en directo. */
    api: "https://www.googleapis.com/youtube/v3",

    /** Renovación del token OAuth (backend de Wavyn). */
    oauthRefresh: BackendConfig.oauthRefresh("youtube"),

    /** Lista de emojis personalizados de YouTube. */
    emojis: "https://gist.githubusercontent.com/ZonianMidian/fc833761e7d31a3e64cd0ff288d61067/raw/youtube_emojis.json"
};

export default YouTubeConfig;
