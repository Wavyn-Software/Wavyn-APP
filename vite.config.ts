import { fileURLToPath } from "node:url";

import { reactRouter } from "@react-router/dev/vite";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { defineConfig } from "vite";

import { AppConfig } from "./config/app";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
    define: {
        __SENTRY_DSN__: JSON.stringify(AppConfig.sentry.dsn),
        __SENTRY_RELEASE__: JSON.stringify(AppConfig.sentry.release)
    },
    plugins: [
        reactRouter(),
        // Los source maps a Sentry, solo con SENTRY_AUTH_TOKEN (en el .env del PC que compila la app; nunca en el
        // repo): los errores muestran el código y no el minificado. Sin asociar commits (Sentry no tiene el repositorio)
        ...(process.env.SENTRY_AUTH_TOKEN
            ? [
                  sentryVitePlugin({
                      org: "xtomanuel",
                      project: "wavyn-app",
                      authToken: process.env.SENTRY_AUTH_TOKEN,
                      release: { name: AppConfig.sentry.release, setCommits: false },
                      sourcemaps: { filesToDeleteAfterUpload: ["build/client/**/*.map"] },
                      telemetry: false
                  })
              ]
            : [])
    ],
    build: { sourcemap: Boolean(process.env.SENTRY_AUTH_TOKEN) },
    envPrefix: [],
    resolve: {
        alias: [
            { find: /^@\/server\//, replacement: `${path("./server")}/` },
            { find: /^@\/shared\//, replacement: `${path("./shared")}/` },
            { find: /^@\/config\//, replacement: `${path("./config")}/` },
            { find: /^@\/types\//, replacement: `${path("./src/types")}/` },
            { find: /^@\//, replacement: `${path("./src")}/` }
        ]
    },
    server: {
        // `pnpm dev`: las páginas aquí y /api pasada al servidor (pnpm dev:server). La aplicación de escritorio en
        // desarrollo (`cargo run -- --dev --vite`) pasa las páginas desde aquí
        host: "127.0.0.1",
        port: 5184,
        strictPort: true,
        // Desde la aplicación de escritorio (5180) el WebSocket de la recarga en caliente conecta aquí: ella solo pasa HTTP
        hmr: { clientPort: 5184 },
        proxy: {
            "/api": `http://${AppConfig.api.host}:${AppConfig.api.port}`
        }
    }
});
