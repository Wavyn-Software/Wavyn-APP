// instrumentation.ts

export async function register() {
    // El notificador usa módulos de Node (ws, crypto): no se carga en el runtime Edge.
    if (process.env.NEXT_RUNTIME === "nodejs") {
        const { default: ApplicationNotifier } = await import("@/server/services/ApplicationNotifier");

        await ApplicationNotifier.initialize();
    }
}
