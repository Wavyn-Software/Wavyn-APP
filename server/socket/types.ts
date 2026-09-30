// server/socket/types.ts
export interface SocketMessage<T = unknown> {
    type: string;
    data: T;
}

export interface SocketContextType {
    connected: boolean;

    send(data: SocketMessage): void;
}
