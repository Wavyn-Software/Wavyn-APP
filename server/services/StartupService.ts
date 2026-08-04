// server/services/StartupService.ts

import StreamElementsRealtimeService from "../modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsRecoveryService from "../modules/streamelements/services/StreamElementsRecoveryService";

class StartupService {
    async initialize() {
        await StreamElementsRecoveryService.initialize();

        await StreamElementsRealtimeService.initialize();
    }
}

export default new StartupService();
