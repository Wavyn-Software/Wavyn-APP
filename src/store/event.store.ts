import { create } from "zustand";

import { StreamEvent } from "@/types/events";

interface EventStore {
    events: StreamEvent[];

    push(event: StreamEvent): void;

    clear(): void;
}

export const useEventStore = create<EventStore>(set => ({
    events: [],

    push(event) {
        set(state => ({
            events: [event, ...state.events].slice(0, 100)
        }));
    },

    clear() {
        set({
            events: []
        });
    }
}));
