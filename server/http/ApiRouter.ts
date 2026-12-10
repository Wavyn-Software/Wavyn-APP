// server/http/ApiRouter.ts

import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";

import { NextRequest } from "@/server/http/next";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Response | Promise<Response>;

/** Una ruta de server/http/api: su ruta (con :param) y lo que exporta su route.ts (GET, POST...). */
export interface ApiRoute {
    path: string;
    handlers: Record<string, unknown>;
}

const METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"] as const;

interface CompiledRoute {
    segments: string[];
    handlers: Record<string, unknown>;
}

/** La ruta que corresponde a un path y sus parámetros (decodificados), o null. */
function match(routes: CompiledRoute[], pathname: string) {
    const parts = pathname.split("/").filter(Boolean);

    for (const route of routes) {
        if (route.segments.length !== parts.length) {
            continue;
        }

        const params: Record<string, string> = {};

        const matches = route.segments.every((segment, index) => {
            if (segment.startsWith(":")) {
                try {
                    params[segment.slice(1)] = decodeURIComponent(parts[index]);
                } catch {
                    return false;
                }

                return true;
            }

            return segment === parts[index];
        });

        if (matches) {
            return { route, params };
        }
    }

    return null;
}

function toRequest(request: IncomingMessage, origin: string): NextRequest {
    const headers = new Headers();

    for (const [name, value] of Object.entries(request.headers)) {
        if (Array.isArray(value)) {
            for (const item of value) headers.append(name, item);
        } else if (value !== undefined) {
            headers.set(name, value);
        }
    }

    const method = request.method ?? "GET";
    const hasBody = method !== "GET" && method !== "HEAD";

    return new NextRequest(new URL(request.url ?? "/", origin), {
        method,
        headers,
        body: hasBody ? (Readable.toWeb(request) as ReadableStream<Uint8Array>) : undefined,
        // Necesario para enviar un cuerpo en streaming
        duplex: hasBody ? "half" : undefined
    } as RequestInit);
}

async function send(response: Response, target: ServerResponse, head: boolean) {
    const headers: Record<string, string | string[]> = {};

    response.headers.forEach((value, name) => {
        if (name === "set-cookie") return;
        headers[name] = value;
    });

    const cookies = response.headers.getSetCookie();
    if (cookies.length) headers["set-cookie"] = cookies;

    target.writeHead(response.status, response.statusText, headers);

    if (head || !response.body) {
        target.end();
        return;
    }

    await new Promise<void>((resolve, reject) => {
        Readable.fromWeb(response.body as import("node:stream/web").ReadableStream<Uint8Array>)
            .on("error", reject)
            .pipe(target)
            .on("finish", resolve)
            .on("error", reject);
    });
}

/**
 * Atiende las rutas de la API con los manejadores de sus route.ts, que reciben una petición estándar (con `nextUrl`) y
 * los parámetros como en el App Router de Next.js.
 */
export function createApiHandler(routes: ApiRoute[], origin: string) {
    const compiled: CompiledRoute[] = routes.map(route => ({
        segments: route.path.split("/").filter(Boolean),
        handlers: route.handlers
    }));

    return async (request: IncomingMessage, response: ServerResponse) => {
        try {
            const url = new URL(request.url ?? "/", origin);
            const found = match(compiled, url.pathname);

            if (!found) {
                response.writeHead(404, { "Content-Type": "application/json" });
                response.end(JSON.stringify({ error: "Not found" }));
                return;
            }

            const method = (request.method ?? "GET").toUpperCase();
            const head = method === "HEAD";
            const handler = (found.route.handlers[method] ?? (head ? found.route.handlers.GET : undefined)) as Handler | undefined;

            if (typeof handler !== "function") {
                const allowed = METHODS.filter(name => typeof found.route.handlers[name] === "function");
                response.writeHead(405, { Allow: allowed.join(", "), "Content-Type": "application/json" });
                response.end(JSON.stringify({ error: "Method not allowed" }));
                return;
            }

            const result = await handler(toRequest(request, origin), { params: Promise.resolve(found.params) });

            await send(result, response, head);
        } catch (error) {
            console.error(`[API] Error en ${request.method} ${request.url}:`, error);

            if (!response.headersSent) {
                response.writeHead(500, { "Content-Type": "application/json" });
                response.end(JSON.stringify({ error: "Internal server error" }));
            } else {
                response.destroy(error as Error);
            }
        }
    };
}
