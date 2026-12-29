// config/app.ts

import packajeJson from "../package.json" with { type: "json" };

export const AppConfig = {
    name: "Wavyn - APP",

    version: packajeJson.version,

    description: packajeJson.description,

    /** La aplicación de escritorio (desktop/, en Rust): sirve la interfaz, los archivos de /public y la API (/api). */
    web: "http://localhost:5180",

    websocket: "ws://localhost:5181",

    /** La descarga de Wavyn - Moderation, que el streamer pasa a sus moderadores. */
    moderationDownload: "https://bcknd.xtomanuel.dev/wavyn-moderation/download",

    overlay: {
        width: 1920,
        height: 1080
    },

    /**
     * Sentry: where the errors of the app go (the pages; desktop/src/app.rs has its own copy). The DSN
     * isn't a secret: it only lets send events. Empty, Sentry stays off.
     */
    sentry: {
        dsn: "https://e6177d39802d9f85c2829aded1acb32e@o4512566487482368.ingest.de.sentry.io/4512568419090512",
        release: `wavyn-app@${packajeJson.version}`
    }
};
