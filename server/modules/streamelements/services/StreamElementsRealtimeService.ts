// server/modules/streamelements/services/StreamElementsRealtimeService.ts

import crypto from "node:crypto";

import { WebSocket } from "ws";

import type { Lifecycle } from "@/server/core/Lifecycle";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import { Platform } from "@/shared/platform/Platform";

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";

import StreamElementsChatProcessor from "./StreamElementsChatProcessor";
import StreamElementsEventProcessor from "./StreamElementsEventProcessor";
import StreamElementsJwtService from "./StreamElementsJwtService";
import StreamElementsRecoveryService from "./StreamElementsRecoveryService";
import StreamElementsService from "./StreamElementsService";

const ASTRO_URL = "wss://astro.streamelements.com/";

/** Ping cada 30 s: si no llega el pong antes del siguiente, la conexión está muerta aunque no se haya cerrado. */
const HEARTBEAT_INTERVAL_MS = 30_000;
/** Sin "welcome" ni respuesta a las suscripciones en este tiempo: se vuelve a intentar. */
const AUTH_TIMEOUT_MS = 20_000;
/** Espera entre reintentos tras perder la conexión (el último se repite). */
const RECONNECT_DELAYS_MS = [2000, 5000, 10_000, 30_000, 60_000];

interface PlatformConnection {
    socket: WebSocket | null;

    connected: boolean;

    authenticated: boolean;

    /** Respuestas pendientes de las suscripciones (activities y chat). */
    pendingSubscriptions: number;

    error: string | null;

    lastMessageAt: number | null;

    reconnectAttempts: number;

    reconnectTimer: ReturnType<typeof setTimeout> | null;

    retryAt: number | null;

    heartbeatTimer: ReturnType<typeof setInterval> | null;

    authTimer: ReturnType<typeof setTimeout> | null;

    awaitingPong: boolean;

    /** Se ha caído una conexión que funcionaba: al volver, se recuperan las actividades perdidas mientras tanto. */
    recoverOnConnect: boolean;
}

/**
 * Realtime de StreamElements (astro) de cada plataforma: actividades (alertas) y mensajes del chat.
 *
 * Si la conexión se cae o deja de responder (ping sin pong), se vuelve a conectar sola con esperas crecientes, y al volver
 * se recuperan las actividades perdidas (StreamElementsRecoveryService). Desde el dashboard también se puede reconectar.
 */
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

        this.clearReconnect(connection);

        const jwt = StreamElementsJwtService.get(platform);

        const channel = StreamElementsService.getChannel(platform);

        if (!jwt || !channel) {
            connection.error = null;
            return;
        }

        const socket = new WebSocket(ASTRO_URL);

        connection.socket = socket;
        connection.connected = false;
        connection.authenticated = false;
        connection.awaitingPong = false;

        this.registerListeners(socket, jwt, channel, platform);

        ApplicationStatusService.notifyChanged();
    }

    private getConnection(platform: Platform): PlatformConnection {
        let connection = this.#connections.get(platform);

        if (!connection) {
            connection = {
                socket: null,
                connected: false,
                authenticated: false,
                pendingSubscriptions: 0,
                error: null,
                lastMessageAt: null,
                reconnectAttempts: 0,
                reconnectTimer: null,
                retryAt: null,
                heartbeatTimer: null,
                authTimer: null,
                awaitingPong: false,
                recoverOnConnect: false
            };

            this.#connections.set(platform, connection);
        }

        return connection;
    }

    /** La conexión de ese socket sigue siendo la actual (no se ha reemplazado ni cerrado a mano). */
    private current(platform: Platform, socket: WebSocket): PlatformConnection | null {
        const connection = this.#connections.get(platform);

        return connection?.socket === socket ? connection : null;
    }

    private registerListeners(socket: WebSocket, jwt: string, channel: string, platform: Platform) {
        socket.on("open", () => {
            const connection = this.current(platform, socket);

            if (!connection) {
                return;
            }

            connection.connected = true;
            connection.lastMessageAt = Date.now();

            this.startHeartbeat(platform, socket, connection);

            // Sin welcome o sin respuesta a las suscripciones, la conexión no sirve: se vuelve a intentar.
            connection.authTimer = setTimeout(() => {
                if (this.current(platform, socket) && !connection.authenticated) {
                    connection.error = "StreamElements no responde. Se volverá a intentar automáticamente.";
                    socket.terminate();
                }
            }, AUTH_TIMEOUT_MS);

            ApplicationStatusService.notifyChanged();
        });

        socket.on("pong", () => {
            const connection = this.current(platform, socket);

            if (connection) {
                connection.awaitingPong = false;
            }
        });

        socket.on("message", raw => {
            const connection = this.current(platform, socket);

            if (!connection) {
                return;
            }

            connection.lastMessageAt = Date.now();

            let message: unknown;

            try {
                message = JSON.parse(raw.toString());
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
                    connection.pendingSubscriptions = 2;

                    this.subscribe(socket, jwt, channel, platform, "channel.activities");

                    this.subscribe(socket, jwt, channel, platform, "channel.chat.message");

                    break;

                case "response":
                    if ("error" in packet && packet.error) {
                        console.error(`[SE:${platform}]`, packet.error, packet.data);

                        // El detalle técnico queda en el log (arriba); el dashboard lo ven los usuarios.
                        connection.error = "StreamElements ha rechazado la conexión. Vuelve a conectar la cuenta de StreamElements.";

                        ApplicationStatusService.notifyChanged();

                        break;
                    }

                    connection.pendingSubscriptions = Math.max(0, connection.pendingSubscriptions - 1);

                    if (!connection.authenticated) {
                        this.onAuthenticated(platform, connection);
                    }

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
                                StreamElementsChatProcessor.process(platform, packet.data);

                                break;
                            }
                        }
                    } catch (error) {
                        console.error(`[SE:${platform}]`, error);
                    }

                    break;
            }
        });

        socket.on("error", error => {
            const connection = this.current(platform, socket);

            if (!connection) {
                return;
            }

            console.error(`[SE:${platform}] Error`, error.message);

            connection.error = "No se puede conectar con StreamElements. Se volverá a intentar automáticamente.";
        });

        socket.on("close", (code, reason) => {
            const text = reason.toString();

            console.warn(`[SE:${platform}] Closed (${code}) ${text}`);

            const connection = this.current(platform, socket);

            if (!connection) {
                return;
            }

            // Se había conectado bien: al volver hay que recuperar lo perdido mientras estaba caída.
            if (connection.authenticated) {
                connection.recoverOnConnect = true;
            }

            connection.error ??= "Se ha perdido la conexión con StreamElements. Se volverá a intentar automáticamente.";

            this.resetSocket(connection);

            this.scheduleReconnect(platform, connection);

            ApplicationStatusService.notifyChanged();
        });
    }

    private onAuthenticated(platform: Platform, connection: PlatformConnection) {
        connection.authenticated = true;
        connection.error = null;
        connection.reconnectAttempts = 0;

        if (connection.authTimer) clearTimeout(connection.authTimer);
        connection.authTimer = null;

        if (connection.recoverOnConnect) {
            connection.recoverOnConnect = false;

            console.info(`[SE:${platform}] Reconectado: recuperando las actividades perdidas.`);

            void StreamElementsRecoveryService.recoverPlatform(platform);
        }

        ApplicationStatusService.notifyChanged();
    }

    private startHeartbeat(platform: Platform, socket: WebSocket, connection: PlatformConnection) {
        connection.heartbeatTimer = setInterval(() => {
            if (!this.current(platform, socket)) {
                return;
            }

            if (connection.awaitingPong) {
                console.warn(`[SE:${platform}] Sin respuesta al ping: se reconecta.`);

                connection.error = "StreamElements ha dejado de responder. Se volverá a intentar automáticamente.";

                socket.terminate();

                return;
            }

            connection.awaitingPong = true;

            try {
                socket.ping();
            } catch {
                socket.terminate();
            }
        }, HEARTBEAT_INTERVAL_MS);

        connection.heartbeatTimer.unref?.();
    }

    private resetSocket(connection: PlatformConnection) {
        if (connection.heartbeatTimer) clearInterval(connection.heartbeatTimer);
        if (connection.authTimer) clearTimeout(connection.authTimer);

        connection.heartbeatTimer = null;
        connection.authTimer = null;
        connection.socket = null;
        connection.connected = false;
        connection.authenticated = false;
        connection.awaitingPong = false;
        connection.pendingSubscriptions = 0;
    }

    private clearReconnect(connection: PlatformConnection) {
        if (connection.reconnectTimer) clearTimeout(connection.reconnectTimer);

        connection.reconnectTimer = null;
        connection.retryAt = null;
    }

    private scheduleReconnect(platform: Platform, connection: PlatformConnection) {
        this.clearReconnect(connection);

        const delay = RECONNECT_DELAYS_MS[Math.min(connection.reconnectAttempts, RECONNECT_DELAYS_MS.length - 1)];

        connection.reconnectAttempts++;
        connection.retryAt = Date.now() + delay;

        connection.reconnectTimer = setTimeout(() => {
            connection.reconnectTimer = null;
            connection.retryAt = null;

            this.initializePlatform(platform);
        }, delay);
    }

    private subscribe(socket: WebSocket, jwt: string, channel: string, platform: Platform, topic: string) {
        if (!this.current(platform, socket)) {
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
        if (platform) {
            this.disconnectPlatform(platform);

            ApplicationStatusService.notifyChanged();

            return;
        }

        for (const currentPlatform of Object.values(Platform)) {
            this.disconnectPlatform(currentPlatform);
        }

        ApplicationStatusService.notifyChanged();
    }

    /** Cierre a mano: no se vuelve a conectar sola. */
    private disconnectPlatform(platform: Platform) {
        const connection = this.#connections.get(platform);

        if (!connection) {
            return;
        }

        this.clearReconnect(connection);

        const socket = connection.socket;

        this.resetSocket(connection);

        connection.error = null;
        connection.reconnectAttempts = 0;

        socket?.close();
    }

    /**
     * Vuelve a conectar (al cambiar la cuenta o desde el dashboard). Con `recover`, al conectar se recuperan las
     * actividades que se hayan podido perder.
     */
    reconnect(platform?: Platform, { recover = false }: { recover?: boolean } = {}) {
        const platforms = platform ? [platform] : Object.values(Platform);

        for (const current of platforms) {
            this.disconnectPlatform(current);

            if (recover) {
                this.getConnection(current).recoverOnConnect = true;
            }

            this.initializePlatform(current);
        }

        ApplicationStatusService.notifyChanged();
    }

    /**
     * Actualizar estado: si la conexión está parada (sin socket ni reintento pendiente), se vuelve a conectar; si funciona
     * o ya se está reconectando, no se toca.
     */
    ensureConnected(platform: Platform) {
        const connection = this.getConnection(platform);

        if (connection.socket || connection.reconnectTimer) {
            return;
        }

        this.initializePlatform(platform);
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

    getHealth(platform: Platform) {
        const connection = this.getConnection(platform);

        return {
            reconnecting: !connection.authenticated && (connection.reconnectTimer !== null || connection.reconnectAttempts > 0),
            error: connection.authenticated ? null : connection.error,
            lastMessageAt: connection.lastMessageAt,
            retryAt: connection.retryAt
        };
    }
}

export default new StreamElementsRealtimeService();
