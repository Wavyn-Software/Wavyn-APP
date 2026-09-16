// server/modules/streamelements/StreamElementsModerationModule.ts

import StreamElementsModerationService from "@/server/modules/streamelements/services/StreamElementsModerationService";

class StreamElementsModerationModule {
    initialize() {
        StreamElementsModerationService.initialize();
    }

    async shutdown() {
        await StreamElementsModerationService.shutdown();
    }
}

export default new StreamElementsModerationModule();
