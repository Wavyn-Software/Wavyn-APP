// server/services/OpenPagesService.ts

import fs from "node:fs";
import path from "node:path";

import { MAIN_PATH } from "@/server/infrastructure/path/applicationPath";

/**
 * Páginas de la aplicación abiertas en el navegador (src/components/Layout/PagePresence.tsx), para que el launcher no abra
 * otra ventana al arrancar (desktop/src/app.rs) si ya hay una: por ejemplo la que se quedó abierta al reiniciar o actualizar
 * la aplicación, que se recarga sola cuando vuelve a responder (SocketProvider).
 *
 * Se guardan en open-pages.json: la aplicación entera se cierra al actualizarse o reiniciarse, y las páginas abiertas antes
 * tienen que seguir contando al volver a abrirse, antes de que se vuelvan a conectar.
 */

/**
 * Una página que no ha dicho nada en este tiempo está cerrada. Las pestañas en segundo plano solo avisan una vez por minuto
 * (el navegador ralentiza sus temporizadores) y una actualización cierra la aplicación uno o dos minutos.
 */
const OPEN_PAGE_TTL_MS = 5 * 60_000;

const PAGES_PATH = path.join(MAIN_PATH, "open-pages.json");

class OpenPagesService {
    /** Última vez que cada página (por su id) dijo que estaba abierta. */
    private read(): Record<string, number> {
        try {
            const data = JSON.parse(fs.readFileSync(PAGES_PATH, "utf8")) as Record<string, unknown>;
            const now = Date.now();

            return Object.fromEntries(
                Object.entries(data).filter(
                    (entry): entry is [string, number] => typeof entry[1] === "number" && now - entry[1] < OPEN_PAGE_TTL_MS
                )
            );
        } catch {
            return {};
        }
    }

    private write(pages: Record<string, number>) {
        try {
            fs.writeFileSync(PAGES_PATH, JSON.stringify(pages));
        } catch (error) {
            console.warn("[OpenPages] No se pudo guardar open-pages.json:", error);
        }
    }

    /** La página está abierta (closed: se acaba de cerrar o recargar). */
    update(id: string, closed: boolean) {
        const pages = this.read();

        if (closed) delete pages[id];
        else pages[id] = Date.now();

        this.write(pages);
    }

    count(): number {
        return Object.keys(this.read()).length;
    }
}

export default new OpenPagesService();
