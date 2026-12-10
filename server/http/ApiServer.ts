// server/http/ApiServer.ts

import http from "node:http";

import { AppConfig } from "@/config/app";

import type { Lifecycle } from "@/server/core/Lifecycle";
import { createApiHandler } from "@/server/http/ApiRouter";
import { API_ROUTES } from "@/server/http/api";

/**
 * Las rutas de la API (/api/...), solo en 127.0.0.1: la aplicación de escritorio (desktop/, en Rust) sirve las páginas en
 * AppConfig.web y le pasa estas peticiones. En desarrollo, Vite hace lo mismo (vite.config.ts).
 */
class ApiServer implements Lifecycle {
    private server: http.Server | null = null;

    async initialize() {
        if (this.server) {
            return;
        }

        const { host, port } = AppConfig.api;
        const server = http.createServer(createApiHandler(API_ROUTES, AppConfig.web));

        await new Promise<void>((resolve, reject) => {
            server.once("error", reject);
            server.listen(port, host, () => {
                server.off("error", reject);
                resolve();
            });
        });

        this.server = server;

        console.log(`🌐 API en http://${host}:${port}`);
    }

    async shutdown() {
        const server = this.server;

        this.server = null;

        if (!server) {
            return;
        }

        server.closeAllConnections();

        await new Promise<void>(resolve => server.close(() => resolve()));
    }
}

export default new ApiServer();
