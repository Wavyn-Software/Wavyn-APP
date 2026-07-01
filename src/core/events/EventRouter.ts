// src/core/events/EventRouter.ts
import EventBus from "./EventBus";

type Handler = (event: any) => void;

class EventRouter {
    private readonly handlers = new Map<string, Set<Handler>>();

    constructor() {
        EventBus.subscribe(event => {
            this.dispatch(event);
        });
    }

    register(
        type: string,

        handler: Handler
    ) {
        if (!this.handlers.has(type)) this.handlers.set(type, new Set());

        this.handlers.get(type)?.add(handler);

        return () => {
            this.handlers.get(type)?.delete(handler);
        };
    }

    private dispatch(event: any) {
        this.handlers.get(event.type)?.forEach(handler => handler(event));
    }
}

export default new EventRouter();
