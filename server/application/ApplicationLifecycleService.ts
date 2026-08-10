// server/services/ApplicationLifecycleService.ts
import AlertScheduler from "@/server/alerts/AlertScheduler";
import type { Lifecycle } from "@/server/core/Lifecycle";
import CommandServer from "@/server/infrastructure/tcp/CommandServer";
import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";

class ApplicationLifecycleService {
    private readonly services: Lifecycle[] = [CommandServer, AlertScheduler, StreamElementsRealtimeService];
    async initialize() {
        for (const service of this.services) {
            await service.initialize();
        }
    }

    async shutdown() {
        for (const service of [...this.services].reverse()) {
            await service.shutdown();
        }
    }

    async restart() {
        await this.shutdown();

        await this.initialize();
    }
}

export default new ApplicationLifecycleService();
