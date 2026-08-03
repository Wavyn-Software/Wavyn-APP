// config/app.ts
export const AppConfig = {
    name: "Streaming Platform",

    version: "1.0.0",

    websocket: process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:5181",

    overlay: {
        width: 1920,
        height: 1080
    }
};
