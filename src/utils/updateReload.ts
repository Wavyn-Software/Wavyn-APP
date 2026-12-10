// src/utils/updateReload.ts

/** Versión instalada que responde la app (server/http/api/update/current), o null si no responde (está cerrada). */
export async function fetchRunningVersion(): Promise<string | null> {
    try {
        const response = await fetch("/api/update/current", { cache: "no-store" });

        if (!response.ok) {
            return null;
        }

        const data = (await response.json()) as { version?: unknown };

        return typeof data.version === "string" ? data.version : null;
    } catch {
        return null;
    }
}

// La página /update que instala una actualización se recarga sola cuando la app vuelve a abrirse, con su mensaje.
let reloadHandledByPage = false;

/** La página abierta se recarga sola al actualizarse: SocketProvider no la recarga también. */
export function handleUpdateReloadInPage(): void {
    reloadHandledByPage = true;
}

export function isUpdateReloadHandledByPage(): boolean {
    return reloadHandledByPage;
}
