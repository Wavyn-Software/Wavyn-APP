// config/app.ts

import packajeJson from "../package.json";

export const AppConfig = {
    name: "Wavyn - APP",

    version: packajeJson.version,

    websocket: "ws://localhost:5181",

    overlay: {
        width: 1920,
        height: 1080
    }
};
