// server/infrastructure/websocket/types.ts
import type { WebSocket } from "ws";

export interface Client {
    id: string;
    socket: WebSocket;
}
