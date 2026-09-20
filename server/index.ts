// server/index.ts

import ApplicationHost from "@/server/application/ApplicationHost";

import { bootstrap } from "@/server/application/bootstrap";

let shutdownStarted = false;

async function shutdown(signal: string) {
    console.log(`\n🛑 Recibida señal ${signal}.`);

    if (shutdownStarted) {
        console.log("⚠️ El cierre ya estaba en progreso. Ignorando señal adicional.");
        return;
    }

    shutdownStarted = true;

    console.log("⏳ Ejecutando ApplicationHost.stop()...");

    try {
        await ApplicationHost.stop();

        console.log("✅ ApplicationHost.stop() terminado.");
        console.log("✅ Aplicación cerrada correctamente.");

        process.exit(0);
    } catch (error) {
        console.error("❌ Error durante el cierre de la aplicación:", error);
        process.exit(1);
    }
}

process.on("SIGINT", () => {
    void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
});

void bootstrap()
    .then(() => ApplicationHost.start())
    .catch(error => {
        console.error("❌ Error durante el inicio de la aplicación:", error);
        process.exit(1);
    });
