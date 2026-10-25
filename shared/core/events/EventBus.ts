// shared/core/events/EventBus.ts

import type { SocketMessage } from "@/shared/socket/SocketMessage";

type Listener = (event: SocketMessage) => void;

export class EventBus {
    private readonly listeners = new Set<Listener>();

    subscribe(listener: Listener) {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    publish(event: SocketMessage) {
        for (const listener of this.listeners) {
            listener(event);
        }
    }
}

export default new EventBus();
