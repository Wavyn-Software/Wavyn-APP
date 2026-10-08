import type { NextConfig } from "next";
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
        NEXT_PUBLIC_APP_VERSION: packageJson.version
    }
};

export default nextConfig;
