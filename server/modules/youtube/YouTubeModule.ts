// server/modules/youtube/YouTubeModule.ts

import type { Lifecycle } from "@/server/core/Lifecycle";

import YouTubeChatDeletionService from "./services/YouTubeChatDeletionService";

class YouTubeModule implements Lifecycle {
    async initialize() {
        await YouTubeChatDeletionService.initialize();
    }

    async shutdown() {
        await YouTubeChatDeletionService.shutdown();
    }

    async reload() {
        await YouTubeChatDeletionService.shutdown();
        await YouTubeChatDeletionService.initialize();
    }
}

export default new YouTubeModule();
