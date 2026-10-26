// server/services/ApplicationNotifier.ts

import WebSocket from "ws";

import { AppConfig } from "@/config/app";

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import { createApplicationStatusUpdatedMessage } from "@/shared/socket/messages/ApplicationStatusMessage";

import manager from "@/server/infrastructure/websocket/manager";

/**
 * Envía el estado de la aplicación a los clientes.
 *
 * En el proceso del servidor se emite directamente; desde las rutas de
 * Next (otro proceso) se envía como cliente WebSocket y el servidor lo reenvía.
 */
class ApplicationNotifier {
    private socket: WebSocket | null = null;

    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    private connectionPromise: Promise<void> | null = null;

    private shuttingDown = false;

    async initialize() {
        this.shuttingDown = false;

        if (this.socket?.readyState === WebSocket.OPEN) {
            return;
        }

        await this.connectUntilReady();
    }

    private async connectUntilReady(): Promise<void> {
        while (!this.shuttingDown) {
            try {
                await this.connect();
                return;
            } catch {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }

    private connect(): Promise<void> {
        if (this.socket?.readyState === WebSocket.OPEN) {
            return Promise.resolve();
        }

        if (this.connectionPromise) {
            return this.connectionPromise;
        }

        this.connectionPromise = new Promise<void>((resolve, reject) => {
            const socket = new WebSocket(AppConfig.websocket);

            this.socket = socket;

            let opened = false;

            socket.once("open", () => {
                opened = true;
                resolve();
            });

            socket.once("error", error => {
                if (!opened) {
                    reject(error);
                }
            });

            socket.once("close", () => {
                if (this.socket === socket) {
                    this.socket = null;
                }

                this.connectionPromise = null;

                if (!opened && !this.shuttingDown) {
                    reject(new Error("La conexión se cerró antes de establecerse"));
                    return;
                }

                if (!this.shuttingDown) {
                    this.scheduleReconnect();
                }
            });
        });

        return this.connectionPromise;
    }

    private scheduleReconnect() {
        if (this.reconnectTimer || this.shuttingDown) {
            return;
        }

        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;

            void this.connectUntilReady();
        }, 1000);
    }

    async broadcast(status: ApplicationStatus) {
        const message = createApplicationStatusUpdatedMessage(status);

        if (manager.isHosting()) {
            manager.broadcast(message);
            return;
        }

        if (this.socket?.readyState !== WebSocket.OPEN) {
            try {
                await this.connectUntilReady();
            } catch {
                return;
            }
        }

        if (this.socket?.readyState !== WebSocket.OPEN) {
            return;
        }

        this.socket.send(JSON.stringify(message));
    }

    async shutdown() {
        this.shuttingDown = true;

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        const socket = this.socket;

        this.socket = null;
        this.connectionPromise = null;

        if (!socket) {
            return;
        }

        socket.close();
    }
}

export default new ApplicationNotifier();
