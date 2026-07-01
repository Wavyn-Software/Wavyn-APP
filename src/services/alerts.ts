import { useAlertStore } from "@/store/alert.store";

import { AlertData } from "@/types/alerts";

class AlertService {
    push(alert: AlertData) {
        useAlertStore.getState().enqueue(alert);
    }

    next() {
        useAlertStore.getState().dequeue();
    }
}

export default new AlertService();
