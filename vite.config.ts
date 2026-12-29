// El .env, con SENTRY_AUTH_TOKEN: Vite no lo carga antes de leer este archivo.
import "dotenv/config";

import { fileURLToPath } from "node:url";

import { reactRouter } from "@react-router/dev/vite";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { defineConfig } from "vite";

import { AppConfig } from "./config/app.ts";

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
                      // Los source maps se suben y no se escriben en build/client
                      sourcemaps: { delete: true },
                      telemetry: false
                  })
              ]
            : [])
    ],
    build: { sourcemap: Boolean(process.env.SENTRY_AUTH_TOKEN) },
    envPrefix: [],
    resolve: {
        alias: [
            { find: /^@\/shared\//, replacement: `${path("./shared")}/` },
            { find: /^@\/config\//, replacement: `${path("./config")}/` },
            { find: /^@\/types\//, replacement: `${path("./src/types")}/` },
            { find: /^@\//, replacement: `${path("./src")}/` }
        ],
        // @wavyn/core (de github.com/Wavyn-Software/Wavyn-Core) usa los paquetes de esta app: una sola copia de React
        dedupe: ["react", "react-dom", "react-router", "lucide-react", "simple-icons", "react-colorful", "framer-motion"]
    },
    // @wavyn/core es código fuente (TypeScript y SCSS): se compila con la app, sin preempaquetarlo como las demás dependencias
    optimizeDeps: { exclude: ["@wavyn/core"] },
    server: {
        // `pnpm dev`: las páginas aquí y /api pasada a la aplicación de escritorio (5180). Ella, en desarrollo
        // (`cargo run -- --dev --vite`), pasa las páginas desde aquí
        host: "127.0.0.1",
        port: 5184,
        strictPort: true,
        // Desde la aplicación de escritorio (5180) el WebSocket de la recarga en caliente conecta aquí: ella solo pasa HTTP
        hmr: { clientPort: 5184 },
        // Sin vigilar lo que se compila: la carpeta de Rust (desktop/target, miles de archivos que Cargo bloquea al compilar
        // y daban EBUSY) ni las de la interfaz y los instaladores
        watch: {
            ignored: ["**/desktop/target/**", "**/build/**", "**/dist/**", "**/release/**", "**/logs/**", "**/cache/**"]
        },
        proxy: {
            "/api": AppConfig.web
        }
    }
});
