import { create } from "zustand";

import { AlertData } from "@/types/alerts";

interface AlertStore {
    queue: AlertData[];

    current?: AlertData;

    enqueue(alert: AlertData): void;

    dequeue(): void;
}

export const useAlertStore = create<AlertStore>((set, get) => ({
    queue: [],

    current: undefined,

    enqueue(alert) {
        console.log("Nueva alerta");

        console.log(alert);

        const queue = [...get().queue, alert];

        set({
            queue,

            current: get().current ?? queue[0]
        });
    },

    dequeue() {
        const queue = [...get().queue];

        queue.shift();

        set({
            queue,

            current: queue[0]
        });
    }
}));
