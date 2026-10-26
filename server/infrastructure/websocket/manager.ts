// server/infrastructure/websocket/manager.ts
import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";

import type { SocketMessage } from "@/shared/socket/SocketMessage";
import { MessageType } from "@/shared/socket/MessageType";
import type { Client } from "./types";

class WebSocketManager {
    private readonly clients = new Map<string, Client>();
    private readonly alertOverlayClients = new Set<string>();

    /** `true` en el proceso que aloja el servidor WebSocket. */
    private hosting = false;

    setHosting(hosting: boolean) {
        this.hosting = hosting;
    }

    isHosting() {
        return this.hosting;
    }

    add(socket: WebSocket) {
        const id = randomUUID();

        this.clients.set(id, {
            id,
            socket
        });

        console.log(`✅ Cliente conectado (${this.clients.size}) -> ${id}`);

        socket.on("close", () => {
            this.clients.delete(id);
            const wasAlertOverlay = this.alertOverlayClients.delete(id);

            if (wasAlertOverlay) {
                this.broadcastAlertOverlayStatus();
            }

            console.log(`❌ Cliente desconectado (${this.clients.size})`);
        });
        return id;
    }

    setAlertOverlayConnected(clientId: string, connected: boolean) {
        const wasConnected = this.alertOverlayClients.has(clientId);

        if (connected && this.clients.has(clientId)) {
            this.alertOverlayClients.add(clientId);
        } else {
            this.alertOverlayClients.delete(clientId);
        }

        if (wasConnected !== this.alertOverlayClients.has(clientId)) {
            this.broadcastAlertOverlayStatus();
        }
    }

    hasAlertOverlayClient() {
        return this.alertOverlayClients.size > 0;
    }

    private broadcastAlertOverlayStatus() {
        this.broadcast({
            type: MessageType.AlertOverlayStatus,
            data: { connected: this.hasAlertOverlayClient() }
        });
    }

    broadcast(data: SocketMessage) {
        const json = JSON.stringify(data);

        for (const client of this.clients.values()) {
            if (client.socket.readyState === WebSocket.OPEN) {
                client.socket.send(json);
            }
        }
    }
}

export default new WebSocketManager();
