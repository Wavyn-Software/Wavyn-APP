// src/lib/openExternal.ts

/**
 * Abre una URL en el navegador predeterminado del sistema a través del servidor
 * local (`/api/open-url`). Necesario en los paneles incrustados como dock en OBS:
 * su navegador (CEF) abriría los enlaces en una ventana nueva dentro de OBS.
 *
 * Las rutas relativas se resuelven contra el origen actual.
 */
export default async function openExternal(url: string): Promise<boolean> {
    try {
        const absolute = new URL(url, window.location.href).toString();

        const response = await fetch("/api/open-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: absolute })
        });

        if (!response.ok) {
            console.error("[OpenExternal] No se pudo abrir el enlace:", absolute);
        }

        return response.ok;
    } catch (error) {
        console.error("[OpenExternal] Error abriendo enlace:", error);
        return false;
    }
}
