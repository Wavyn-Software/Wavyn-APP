// server/services/StartupService.ts

import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsRecoveryService from "@/server/modules/streamelements/services/StreamElementsRecoveryService";

class StartupService {
    async initialize() {
        await StreamElementsRecoveryService.initialize();

        await StreamElementsRealtimeService.initialize();
    }
}

export default new StartupService();
