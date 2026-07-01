import { Alert } from "./Alert";

type Listener = (alert: Alert | null) => void;

class AlertStore {
    private current: Alert | null = null;

    private readonly listeners = new Set<Listener>();

    set(alert: Alert | null) {
        this.current = alert;

        this.listeners.forEach(listener => listener(alert));
    }

    get() {
        return this.current;
    }

    subscribe(listener: Listener) {
        this.listeners.add(listener);

        listener(this.current);

        return () => {
            this.listeners.delete(listener);
        };
    }
}

export default new AlertStore();
