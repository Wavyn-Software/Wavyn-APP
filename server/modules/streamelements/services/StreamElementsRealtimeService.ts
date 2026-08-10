// server/modules/streamelements/services/StreamElementsRealtimeService.ts

import crypto from "node:crypto";

import type { Lifecycle } from "@/server/core/Lifecycle";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import StreamElementsEventProcessor from "./StreamElementsEventProcessor";
import StreamElementsJwtService from "./StreamElementsJwtService";
import StreamElementsService from "./StreamElementsService";

class StreamElementsRealtimeService implements Lifecycle {
    #socket: WebSocket | null = null;

    #connected = false;

    #authenticated = false;

    initialize() {
        if (this.#socket) {
            return;
        }

        const jwt = StreamElementsJwtService.get();

        const channel = StreamElementsService.getChannel();

        if (!jwt || !channel) {
            return;
        }

        const socket = new WebSocket("wss://astro.streamelements.com/");

        this.#socket = socket;

        this.registerListeners(socket, jwt, channel);
    }

    private registerListeners(socket: WebSocket, jwt: string, channel: string) {
        socket.onopen = () => {
            // Ignorar eventos de un socket que ya no es el actual.
            if (this.#socket !== socket) {
                return;
            }

            this.#connected = true;

            ApplicationStatusService.notifyChanged();
        };

        socket.onmessage = event => {
            // Ignorar mensajes de un socket antiguo.
            if (this.#socket !== socket) {
                return;
            }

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
                    this.subscribe(socket, jwt, channel);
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
                        console.error("[SE]", error);
                    }

                    break;
            }
        };

        socket.onerror = error => {
            if (this.#socket !== socket) {
                return;
            }

            console.error("[SE] Error", error);
        };

        socket.onclose = event => {
            console.warn(`[SE] Closed (${event.code}) ${event.reason}`);

            // El socket puede haber sido reemplazado por otro.
            if (this.#socket !== socket) {
                return;
            }

            this.#socket = null;

            this.#connected = false;

            this.#authenticated = false;

            ApplicationStatusService.notifyChanged();
        };
    }

    private subscribe(socket: WebSocket, jwt: string, channel: string) {
        if (this.#socket !== socket) {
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

        socket.send(JSON.stringify(payload));
    }

    disconnect() {
        const socket = this.#socket;

        if (!socket) {
            return;
        }

        this.#socket = null;

        this.#connected = false;

        this.#authenticated = false;

        ApplicationStatusService.notifyChanged();

        socket.close();
    }

    reconnect() {
        this.disconnect();

        this.initialize();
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
