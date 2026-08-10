// server/websocket/types.ts
import type { WebSocket } from "ws";

export interface Client {
    id: string;
    socket: WebSocket;
}

export interface SocketMessage<T = unknown> {
    type: string;
    data: T;
}
