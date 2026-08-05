// server/bootstrap-electron.ts
import { bootstrap } from "./application/bootstrap";
import ModuleManager from "./core/ModuleManager";

async function start() {
    // indicate startup has been requested (this will always print)
    console.log("Iniciando backend para Electron...");

    // Instrument process events to debug unexpected shutdowns
    process.on("exit", (code) => console.log("process.exit event, code=", code));
    process.on("beforeExit", (code) => console.log("process.beforeExit, code=", code));
    process.on("disconnect", () => console.log("process.disconnect"));
    process.on("SIGINT", () => console.log("received SIGINT"));
    process.on("SIGTERM", () => console.log("received SIGTERM"));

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
        console.log("Shutting down backend...");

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
