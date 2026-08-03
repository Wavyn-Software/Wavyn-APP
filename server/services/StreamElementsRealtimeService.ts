// server/services/StreamElementsRealtimeService.ts

import { type Socket, io } from "socket.io-client";

import TwitchOAuthService from "./TwitchOAuthService";

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import StreamElementsEventProcessor from "./StreamElementsEventProcessor";

interface ImportResult {
    total: number;

    imported: number;

    skipped: number;
}

class StreamElementsRealtimeService {
    #socket: Socket | null = null;

    #connected = false;

    #authenticated = false;

    async initialize() {
        if (this.#socket) {
            return;
        }

        const accessToken = await TwitchOAuthService.getAccessToken();

        if (!accessToken) {
            return;
        }

        this.connect(accessToken);
    }

    private connect(accessToken: string) {
        this.#socket = io("https://realtime.streamelements.com", {
            transports: ["websocket"]
        });

        this.registerListeners(accessToken);
    }

    private authenticate(accessToken: string) {
        this.#socket?.emit("authenticate", {
            method: "oauth2",

            token: accessToken
        });
    }

    private registerListeners(accessToken: string) {
        if (!this.#socket) {
            return;
        }

        this.#socket.on("connect", () => {
            this.#connected = true;

            console.info("[StreamElements] Connected");

            this.authenticate(accessToken);
        });

        this.#socket.on("authenticated", data => {
            this.#authenticated = true;

            console.info(`[StreamElements] Authenticated (${data.channelId})`);
        });

        this.#socket.on("disconnect", reason => {
            this.#connected = false;
            this.#authenticated = false;

            console.warn(`[StreamElements] Disconnected (${reason})`);
        });

        this.#socket.on("unauthorized", error => {
            console.error("[StreamElements] Unauthorized", error);
        });

        this.#socket.on("event", (activity: StreamElementsActivity) => {
            try {
                StreamElementsEventProcessor.process(activity);
            } catch (error) {
                console.error("[StreamElementsRealtime]", activity, error);
            }
        });

        this.#socket.on("event:test", activity => {
            console.log("[TEST]", activity);
        });

        this.#socket.on("event:update", activity => {
            console.log("[UPDATE]", activity);
        });

        this.#socket.on("event:reset", activity => {
            console.log("[RESET]", activity);
        });
    }

    isConnected() {
        return this.#connected;
    }

    isAuthenticated() {
        return this.#authenticated;
    }
}

export default new StreamElementsRealtimeService();
