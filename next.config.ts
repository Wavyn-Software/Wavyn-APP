import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { AppConfig } from "./config/app";
import packageJson from "./package.json";

const nextConfig: NextConfig = {
    output: "standalone",

    serverExternalPackages: ["better-sqlite3"],

    outputFileTracingIncludes: {
        "/*": ["./node_modules/better-sqlite3/**/*"]
    },

    webpack: (config, { isServer }) => {
        if (isServer) {
            config.externals = config.externals || [];

            config.externals.push({
                "better-sqlite3": "commonjs better-sqlite3"
            });
        }

        return config;
    },

    env: {
        NEXT_PUBLIC_APP_VERSION: packageJson.version,
        // Sentry del servidor y de las páginas (src/lib/sentry.ts)
        NEXT_PUBLIC_SENTRY_DSN: AppConfig.sentry.dsn
    }
};

/**
 * Sentry: la release es la de la app (wavyn-app@<versión>), y el build sube los source maps a Sentry solo con
 * SENTRY_AUTH_TOKEN (en el .env del PC que compila la app; nunca en el repo), para que los errores muestren el código
 * y no el minificado.
 */
export default withSentryConfig(nextConfig, {
    org: "xtomanuel",
    project: "wavyn-app",
    authToken: process.env.SENTRY_AUTH_TOKEN,
    // Sin asociar commits a la release: Sentry no tiene el repositorio conectado (GitHub)
    release: { name: AppConfig.sentry.release, setCommits: false },
    widenClientFileUpload: true,
    telemetry: false,
    silent: !process.env.CI
});
