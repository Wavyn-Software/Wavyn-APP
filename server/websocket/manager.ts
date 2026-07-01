import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";

import { Client } from "./types";

class WebSocketManager {
    private readonly clients = new Map<string, Client>();

    add(socket: WebSocket) {
        const id = randomUUID();

        this.clients.set(id, {
            id,
            socket
        });

        console.log(`✅ Cliente conectado (${this.clients.size})`);

        socket.on("close", () => {
            this.clients.delete(id);

            console.log(`❌ Cliente desconectado (${this.clients.size})`);
        });
    }

    broadcast(data: unknown) {
        const json = JSON.stringify(data);

        for (const client of this.clients.values()) {
            if (client.socket.readyState === WebSocket.OPEN) {
                client.socket.send(json);
            }
        }
    }
}

export default new WebSocketManager();
