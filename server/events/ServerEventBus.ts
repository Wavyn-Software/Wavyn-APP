// server/events/ServerEventBus.ts
import type ServerEventType from "./ServerEventType";

type Listener<T = unknown> = (payload: T) => void;

class ServerEventBus {
    private readonly listeners = new Map<ServerEventType, Listener[]>();

    subscribe<T>(
        type: ServerEventType,

        listener: Listener<T>
    ) {
        const listeners = this.listeners.get(type) ?? [];

        listeners.push(listener as Listener);

        this.listeners.set(type, listeners);
    }

    publish<T>(event: {
        type: ServerEventType;

        payload: T;
    }) {
        const listeners = this.listeners.get(event.type);

        if (!listeners) return;

        for (const listener of listeners) {
            (listener as Listener<T>)(event.payload);
        }
    }
}

export default new ServerEventBus();
