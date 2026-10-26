// config/app.ts

import packajeJson from "../package.json";

export const AppConfig = {
    name: "Wavyn - APP",

    version: packajeJson.version,

    description: packajeJson.description,

    /** Next.js: sirve la interfaz y los archivos de /public. */
    web: "http://localhost:5180",

    websocket: "ws://localhost:5181",

    /** Servidor TCP de comandos del backend (Next.js y Electron → servidor). */
    commandServer: {
        host: "127.0.0.1",
        port: 5182
    },

    overlay: {
        width: 1920,
        height: 1080
    }
};
