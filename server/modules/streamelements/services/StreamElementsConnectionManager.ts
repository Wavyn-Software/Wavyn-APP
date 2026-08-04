// server/services/StreamElementsConnectionManager.ts

import ApplicationStatusService from "@/server/services/ApplicationStatusService";
import StreamElementsRealtimeService from "./StreamElementsRealtimeService";

class StreamElementsConnectionManager {
    async connect() {
        await StreamElementsRealtimeService.reconnect();

        ApplicationStatusService.notifyChanged();
    }

    disconnect() {
        StreamElementsRealtimeService.disconnect();

        ApplicationStatusService.notifyChanged();
    }

    refreshStatus() {
        ApplicationStatusService.notifyChanged();
    }
}

export default new StreamElementsConnectionManager();
