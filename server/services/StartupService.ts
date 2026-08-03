// server/services/StartupService.ts

import StreamElementsRealtimeService from "./StreamElementsRealtimeService";
import StreamElementsRecoveryService from "./StreamElementsRecoveryService";

class StartupService {
    async initialize() {
        await StreamElementsRecoveryService.initialize();

        await StreamElementsRealtimeService.initialize();
    }
}

export default new StartupService();
