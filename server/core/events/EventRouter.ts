// server/core/events/EventRouter.ts

import EventBus from "./EventBus";

type Handler<T = unknown> = (data: T) => void;

interface RoutedEvent<T = unknown> {
    type: string;

    data: T;
}

class EventRouter {
    private readonly handlers = new Map<string, Set<Handler>>();

    constructor() {
        EventBus.subscribe(event => {
            this.dispatch(event);
        });
    }

    register<T = unknown>(
        type: string,

        handler: Handler<T>
    ) {
        if (!this.handlers.has(type)) {
            this.handlers.set(type, new Set());
        }

        this.handlers.get(type)?.add(handler as Handler);

        return () => {
            this.handlers.get(type)?.delete(handler as Handler);

            if (this.handlers.get(type)?.size === 0) {
                this.handlers.delete(type);
            }
        };
    }

    private dispatch(event: RoutedEvent) {
        const handlers = this.handlers.get(event.type);

        if (!handlers) {
            return;
        }

        for (const handler of handlers) {
            handler(event.data);
        }
    }
}

export default new EventRouter();
