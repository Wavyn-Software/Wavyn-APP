// shared/socket/SocketContextType.ts

import type { SocketMessage } from "./SocketMessage";

export interface SocketContextType {
    connected: boolean;

    send(data: SocketMessage): void;
}
