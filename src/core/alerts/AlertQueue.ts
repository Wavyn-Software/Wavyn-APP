import { Alert } from "./Alert";

export default class AlertQueue {
    private queue: Alert[] = [];

    enqueue(alert: Alert) {
        this.queue.push(alert);
    }

    dequeue() {
        return this.queue.shift();
    }

    peek() {
        return this.queue[0] ?? null;
    }

    clear() {
        this.queue = [];
    }

    get length() {
        return this.queue.length;
    }
}
