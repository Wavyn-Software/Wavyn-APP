// config/app.ts

import packajeJson from "../package.json";

export const AppConfig = {
    name: "Wavyn - APP",

    version: packajeJson.version,

    description: packajeJson.description,

    /** La aplicación de escritorio (desktop/, en Rust): sirve la interfaz y los archivos de /public, y pasa /api al servidor. */
    web: "http://localhost:5180",

    /** La API del servidor (server/http/ApiServer.ts): solo local, la aplicación de escritorio le pasa /api. */
    api: {
        host: "127.0.0.1",
        port: 5183
    },

    websocket: "ws://localhost:5181",

    /** Servidor TCP de comandos del backend (la aplicación de escritorio y la API → servidor). */
    commandServer: {
        host: "127.0.0.1",
        port: 5182
    },

    overlay: {
        width: 1920,
        height: 1080
    },

    /**
     * Sentry: where the errors of the app go (the server and the pages; desktop/src/app.rs has its own copy). The DSN
     * isn't a secret: it only lets send events. Empty, Sentry stays off.
     */
    sentry: {
        dsn: "https://e6177d39802d9f85c2829aded1acb32e@o4512566487482368.ingest.de.sentry.io/4512568419090512",
        release: `wavyn-app@${packajeJson.version}`
    }
};
