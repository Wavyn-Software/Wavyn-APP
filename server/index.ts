// server/index.ts

import ApplicationHost from "@/server/application/ApplicationHost";

import { bootstrap } from "@/server/application/bootstrap";

let shutdownStarted = false;

async function shutdown() {
    if (shutdownStarted) {
        return;
    }

    shutdownStarted = true;

    try {
        await ApplicationHost.stop();

        process.exit(0);
    } catch (error) {
        console.error("❌ Error durante el cierre de la aplicación:", error);
        process.exit(1);
    }
}

process.on("SIGINT", () => {
    void shutdown();
});

process.on("SIGTERM", () => {
    void shutdown();
});

void bootstrap()
    .then(() => ApplicationHost.start())
    .catch(error => {
        console.error("❌ Error durante el inicio de la aplicación:", error);
        process.exit(1);
    });
