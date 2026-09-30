// server/events/ApplicationEventBus.ts

type ApplicationStateListener = () => void;

class ApplicationEventBus {
    private readonly statusListeners = new Set<ApplicationStateListener>();

    subscribeStatusChanged(listener: ApplicationStateListener) {
        this.statusListeners.add(listener);

        return () => {
            this.statusListeners.delete(listener);
        };
    }

    publishStatusChanged() {
        for (const listener of this.statusListeners) {
            listener();
        }
    }
}

export default new ApplicationEventBus();
