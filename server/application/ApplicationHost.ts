// server/application/ApplicationHost.ts

import CommandServer from "@/server/infrastructure/tcp/CommandServer";
import ApplicationService from "@/server/services/ApplicationService";

class ApplicationHost {
    constructor() {
        CommandServer.onShutdownRequested(() => {
            void this.stop();
        });
    }

    async start() {
        await CommandServer.initialize();
        await ApplicationService.initialize();
    }

    async stopApplication() {
        await ApplicationService.shutdown();
    }

    async stop() {
        await this.stopApplication();
        await CommandServer.shutdown();
    }

    async restart() {
        await ApplicationService.restart();
    }

    async update() {
        return await ApplicationService.update();
    }

    async installUpdate() {
        return await ApplicationService.installUpdate();
    }

    getUpdateStatus() {
        return ApplicationService.getUpdateStatus();
    }

    getUpdateInstallerPath() {
        return ApplicationService.getUpdateInstallerPath();
    }

    markUpdateInstalling() {
        ApplicationService.markUpdateInstalling();
    }
}

export default new ApplicationHost();
