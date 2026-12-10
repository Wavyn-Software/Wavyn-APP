// server/application/ApplicationHost.ts

import ApiServer from "@/server/http/ApiServer";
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
        // Fuera de los módulos: reiniciar la aplicación desde la página no corta la petición que lo pide
        await ApiServer.initialize();
        await ApplicationService.initialize();
    }

    async stopApplication() {
        await ApplicationService.shutdown();
    }

    async stop() {
        await this.stopApplication();
        await ApiServer.shutdown();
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
