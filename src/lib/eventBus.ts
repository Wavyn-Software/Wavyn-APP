import { EventType, StreamEvent } from "@/types/events";

type Listener<T> = (event: StreamEvent<T>) => void;

class EventBus {
    private readonly listeners = new Map<EventType, Set<Listener<any>>>();

    subscribe<T>(type: EventType, listener: Listener<T>) {
        if (!this.listeners.has(type)) this.listeners.set(type, new Set());

        this.listeners.get(type)!.add(listener);

        return () => {
            this.listeners.get(type)?.delete(listener);
        };
    }

    publish<T>(event: StreamEvent<T>) {
        this.listeners.get(event.type)?.forEach(listener => listener(event));
    }
}

export default new EventBus();
