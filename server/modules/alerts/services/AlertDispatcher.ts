// server/modules/alerts/services/AlertDispatcher.ts

import type { AlertEvent } from "@/shared/models/AlertEvent";

import AlertService from "./AlertService";

class AlertDispatcher {
    dispatch(event: AlertEvent) {
        AlertService.create(event.platform, event.type, event.provider, event.payload);
    }
}

export default new AlertDispatcher();
