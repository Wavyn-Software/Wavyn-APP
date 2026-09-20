// server/modules/streamelements/services/StreamElementsRealtimeService.ts

import crypto from "node:crypto";

import type { Lifecycle } from "@/server/core/Lifecycle";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import { Platform } from "@/shared/platform/Platform";

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";

import StreamElementsChatProcessor from "./StreamElementsChatProcessor";
import StreamElementsEventProcessor from "./StreamElementsEventProcessor";
import StreamElementsJwtService from "./StreamElementsJwtService";
import StreamElementsService from "./StreamElementsService";

interface PlatformConnection {
    socket: WebSocket | null;

    connected: boolean;

    authenticated: boolean;
}

class StreamElementsRealtimeService implements Lifecycle {
    readonly #connections = new Map<Platform, PlatformConnection>();

    initialize() {
        this.initializePlatform(Platform.Twitch);
        this.initializePlatform(Platform.Kick);
        this.initializePlatform(Platform.YouTube);
    }

    private initializePlatform(platform: Platform) {
        const connection = this.getConnection(platform);

        if (connection.socket) {
            return;
        }

        const jwt = StreamElementsJwtService.get(platform);

        const channel = StreamElementsService.getChannel(platform);

        if (!jwt || !channel) {
            return;
        }

        const socket = new WebSocket("wss://astro.streamelements.com/");

        connection.socket = socket;
        connection.connected = false;
        connection.authenticated = false;

        this.registerListeners(socket, jwt, channel, platform);
    }

    private getConnection(platform: Platform): PlatformConnection {
        let connection = this.#connections.get(platform);

        if (!connection) {
            connection = {
                socket: null,
                connected: false,
                authenticated: false
            };

            this.#connections.set(platform, connection);
        }

        return connection;
    }

    private registerListeners(socket: WebSocket, jwt: string, channel: string, platform: Platform) {
        socket.onopen = () => {
            const connection = this.#connections.get(platform);

            if (connection?.socket !== socket) {
                return;
            }

            connection.connected = true;

            ApplicationStatusService.notifyChanged();
        };

        socket.onmessage = event => {
            const connection = this.#connections.get(platform);

            if (connection?.socket !== socket) {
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
                    this.subscribe(socket, jwt, channel, platform, "channel.activities");

                    this.subscribe(socket, jwt, channel, platform, "channel.chat.message");

                    break;

                case "response":
                    if ("error" in packet) {
                        console.error(`[SE:${platform}]`, packet.error, packet.data);

                        break;
                    }

                    connection.authenticated = true;

                    ApplicationStatusService.notifyChanged();

                    break;

                case "message":
                    try {
                        switch (packet.topic) {
                            case "channel.activities": {
                                const activity = packet.data as StreamElementsActivity;

                                StreamElementsEventProcessor.process(platform, activity);

                                break;
                            }

                            case "channel.chat.message": {
                                console.log(`[SE:${platform}] Chat message received:`, packet.data);
                                StreamElementsChatProcessor.process(platform, packet.data);

                                break;
                            }
                        }
                    } catch (error) {
                        console.error(`[SE:${platform}]`, error);
                    }

                    break;
            }
        };

        socket.onerror = error => {
            const connection = this.#connections.get(platform);

            if (connection?.socket !== socket) {
                return;
            }

            console.error(`[SE:${platform}] Error`, error);
        };

        socket.onclose = event => {
            console.warn(`[SE:${platform}] Closed (${event.code}) ${event.reason}`);

            const connection = this.#connections.get(platform);

            if (connection?.socket !== socket) {
                return;
            }

            connection.socket = null;
            connection.connected = false;
            connection.authenticated = false;

            ApplicationStatusService.notifyChanged();
        };
    }

    private subscribe(socket: WebSocket, jwt: string, channel: string, platform: Platform, topic: string) {
        const connection = this.#connections.get(platform);

        if (connection?.socket !== socket) {
            return;
        }

        const payload = {
            type: "subscribe",

            nonce: crypto.randomUUID(),

            data: {
                topic,
                room: channel,
                token: jwt,
                token_type: "jwt"
            }
        };

        socket.send(JSON.stringify(payload));
    }

    disconnect(platform?: Platform) {
        console.log(`[SE:Realtime] disconnect() ${platform ?? "todas las plataformas"}`);

        if (platform) {
            this.disconnectPlatform(platform);

            console.log(`[SE:Realtime] ${platform} desconectada`);

            ApplicationStatusService.notifyChanged();

            return;
        }

        for (const currentPlatform of Object.values(Platform)) {
            console.log(`[SE:Realtime] Desconectando ${currentPlatform}...`);

            this.disconnectPlatform(currentPlatform);

            console.log(`[SE:Realtime] ${currentPlatform} desconectada`);
        }

        console.log("[SE:Realtime] Todas las plataformas desconectadas");

        ApplicationStatusService.notifyChanged();

        console.log("[SE:Realtime] disconnect() terminado");
    }

    private disconnectPlatform(platform: Platform) {
        console.log(`[SE:Realtime] disconnectPlatform(${platform})`);

        const connection = this.#connections.get(platform);

        if (!connection?.socket) {
            console.log(`[SE:Realtime] ${platform}: no hay socket`);
            return;
        }

        connection.socket = null;
        connection.connected = false;
        connection.authenticated = false;

        console.log(`[SE:Realtime] ${platform}: WebSocket desconectado internamente`);
    }

    reconnect(platform?: Platform) {
        if (platform) {
            this.disconnect(platform);

            this.initializePlatform(platform);

            return;
        }

        this.disconnect();

        this.initialize();
    }

    shutdown() {
        this.disconnect();
    }

    isConnected(platform: Platform) {
        return this.getConnection(platform).connected;
    }

    isAuthenticated(platform: Platform) {
        return this.getConnection(platform).authenticated;
    }
}

export default new StreamElementsRealtimeService();
