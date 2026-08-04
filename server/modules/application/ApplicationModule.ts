// server/modules/application/ApplicationModule.ts
import type { Lifecycle } from "@/server/core/Lifecycle";

import AlertScheduler from "@/server/alerts/AlertScheduler";
import CommandServer from "@/server/commands/CommandServer";

class ApplicationModule implements Lifecycle {
    async initialize() {
        CommandServer.initialize();

        await AlertScheduler.initialize();
    }

    async shutdown() {
        await AlertScheduler.shutdown();

        CommandServer.shutdown();
    }
}

export default new ApplicationModule();
