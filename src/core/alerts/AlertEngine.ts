import AlertQueue from "./AlertQueue";
import AlertStore from "./AlertStore";
import { Alert } from "./Alert";

class AlertEngine {
    private readonly queue = new AlertQueue();

    private playing = false;

    push(alert: Alert) {
        this.queue.enqueue(alert);

        this.next();
    }

    private next() {
        if (this.playing) return;

        const alert = this.queue.dequeue();

        if (!alert) return;

        this.playing = true;

        AlertStore.set(alert);

        setTimeout(() => {
            AlertStore.set(null);

            this.playing = false;

            this.next();
        }, alert.duration);
    }
}

export default new AlertEngine();
