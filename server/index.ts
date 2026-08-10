// server/index.ts

import ApplicationHost from "@/server/application/ApplicationHost";
import { bootstrap } from "@/server/application/bootstrap";

async function shutdown(signal: string) {
    console.log(`\n🛑 Recibida señal ${signal}. Cerrando aplicación...`);

    try {
        await ApplicationHost.stop();

        console.log("✅ Aplicación cerrada correctamente.");

        process.exit(0);
    } catch (error) {
        console.error("❌ Error durante el cierre de la aplicación:", error);

        process.exit(1);
    }
}

process.once("SIGINT", () => {
    void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
});

void bootstrap()
    .then(() => ApplicationHost.start())
    .catch(error => {
        console.error("❌ Error durante el inicio de la aplicación:", error);

        process.exit(1);
    });
