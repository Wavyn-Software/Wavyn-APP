// server/services/StreamElementsRealtimeService.ts

import crypto from "node:crypto";

import StreamElementsEventProcessor from "@/server/modules/streamelements/services/StreamElementsEventProcessor";
import StreamElementsJwtService from "@/server/modules/streamelements/services/StreamElementsJwtService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import ApplicationStatusService from "@/server/services/ApplicationStatusService";

class StreamElementsRealtimeService {
    #socket: WebSocket | null = null;

    #connected = false;

    #authenticated = false;

    async initialize() {
        if (this.#socket) {
            return;
        }

        const jwt = StreamElementsJwtService.get();

        const channel = StreamElementsService.getChannel();

        if (!jwt || !channel) {
            return;
        }

        this.#socket = new WebSocket("wss://astro.streamelements.com/");

        this.registerListeners(jwt, channel);
    }

    private registerListeners(jwt: string, channel: string) {
        if (!this.#socket) {
            return;
        }

        this.#socket.onopen = () => {
            this.#connected = true;

            ApplicationStatusService.notifyChanged();
        };

        this.#socket.onmessage = event => {
            let message: unknown;

            try {
                message = JSON.parse(event.data);
            } catch {
                return;
            }

            const packet = message as {
                type?: string;

                topic?: string;

                room?: string;

                error?: string;

                data?: any;
            };

            switch (packet.type) {
                case "welcome":
                    this.subscribe(jwt, channel);

                    break;

                case "response":
                    if ("error" in packet) {
                        console.error("[SE]", packet.error, packet.data);

                        break;
                    }

                    this.#authenticated = true;

                    ApplicationStatusService.notifyChanged();

                    break;

                case "message":
                    try {
                        StreamElementsEventProcessor.process(packet.data);
                    } catch (error) {
                        console.error(error);
                    }

                    break;
            }
        };

        this.#socket.onerror = error => {
            console.error("[SE] Error", error);
        };

        this.#socket.onclose = event => {
            console.warn(`[SE] Closed (${event.code}) ${event.reason}`);

            this.#socket = null;

            this.#connected = false;

            this.#authenticated = false;

            ApplicationStatusService.notifyChanged();
        };
    }

    private subscribe(jwt: string, channel: string) {
        if (!this.#socket) {
            return;
        }

        const payload = {
            type: "subscribe",

            nonce: crypto.randomUUID(),

            data: {
                topic: "channel.activities",

                room: channel,

                token: jwt,

                token_type: "jwt"
            }
        };

        this.#socket.send(JSON.stringify(payload));
    }

    disconnect() {
        this.#socket?.close();

        this.#socket = null;

        this.#connected = false;

        this.#authenticated = false;

        ApplicationStatusService.notifyChanged();
    }

    async reconnect() {
        this.disconnect();

        await this.initialize();
    }

    shutdown() {
        this.disconnect();
    }

    isConnected() {
        return this.#connected;
    }

    isAuthenticated() {
        return this.#authenticated;
    }
}

export default new StreamElementsRealtimeService();
