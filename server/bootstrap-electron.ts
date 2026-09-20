// server/bootstrap-electron.ts
import { bootstrap } from "./application/bootstrap";
import ModuleManager from "./core/ModuleManager";

async function start() {
    // Start bootstrap asynchronously so we don't block attaching handlers
    const bootstrapPromise = bootstrap()
        .then(() => {
            console.log("Backend initialized for Electron.");
        })
        .catch(err => {
            console.error("Failed to initialize backend for Electron:", err);
            process.exit(1);
        });

    // Keep process alive until explicit shutdown (Electron controls lifecycle).
    const stop = async () => {
        try {
            await ModuleManager.shutdown();
        } catch (err) {
            console.error("Error during shutdown:", err);
        }

        // If bootstrap still running, wait briefly to let it settle
        try {
            await Promise.race([bootstrapPromise, new Promise(res => setTimeout(res, 200))]);
        } catch {}

        process.exit(0);
    };

    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);

    process.on("uncaughtException", err => {
        console.error("Uncaught exception:", err);
        process.exit(1);
    });

    process.on("unhandledRejection", (reason, promise) => {
        console.error("Unhandled rejection:", reason);
        // keep running; Electron may choose to stop the process
    });

    // never-resolving promise to keep Node event loop active
    await new Promise(() => {});
}

start();
