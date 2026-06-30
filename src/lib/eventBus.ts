type Listener = (event: unknown) => void;

class EventBus {
    private readonly listeners = new Set<Listener>();

    subscribe(listener: Listener) {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    emit(event: unknown) {
        for (const listener of this.listeners) {
            listener(event);
        }
    }
}

export const eventBus = new EventBus();
