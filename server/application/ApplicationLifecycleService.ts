// server/services/ApplicationLifecycleService.ts
import AlertScheduler from "../alerts/AlertScheduler";
import CommandServer from "../commands/CommandServer";
import type { Lifecycle } from "../core/Lifecycle";
import StreamElementsRealtimeService from "../modules/streamelements/services/StreamElementsRealtimeService";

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
