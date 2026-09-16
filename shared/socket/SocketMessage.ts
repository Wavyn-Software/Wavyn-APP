// shared/socket/SocketMessage.ts

import type { MessageType } from "./MessageType";

export interface SocketMessage<T = unknown> {
    type: MessageType;

    data: T;
}
