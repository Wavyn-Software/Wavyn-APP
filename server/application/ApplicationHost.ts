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
        console.log("⏳ Cerrando ApplicationService...");

        await ApplicationService.shutdown();

        console.log("✅ ApplicationService cerrado.");
    }

    async stop() {
        console.log("⏳ ApplicationHost.stop() iniciado.");

        await this.stopApplication();

        console.log("⏳ Cerrando CommandServer...");

        await CommandServer.shutdown();

        console.log("✅ CommandServer cerrado.");
        console.log("✅ ApplicationHost.stop() terminado.");
    }

    async restart() {
        await ApplicationService.restart();
    }
}

export default new ApplicationHost();
