// src/core/events/EventBus.ts
import type { SocketMessage } from "../socket/types";

type Listener = (event: SocketMessage) => void;

class EventBus {
    private readonly listeners = new Set<Listener>();

    subscribe(listener: Listener) {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    publish(event: SocketMessage) {
        this.listeners.forEach(listener => {
            listener(event);
        });
    }
}

export default new EventBus();
