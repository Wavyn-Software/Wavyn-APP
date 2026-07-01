/**
 * Wrapper that runs `pnpm dev` and automatically restarts it when the process
 * exits with code 0 (e.g. triggered by /api/dev-restart to reload Infisical secrets).
 * Exit with code 1 (crash) stops the loop so errors are not hidden.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

import dotenv from "dotenv";

// Capture what came from the shell ONCE (before we mutate process.env).
// On restart, we restore this baseline and delete wrapper-injected keys so
// removed/renamed env vars don't stick around across restarts.
const BASELINE_ENV = { ...process.env };
const SHELL_KEYS = new Set(Object.keys(process.env));

function resetEnvToBaseline() {
    // Remove keys added by this wrapper in previous runs.
    for (const key of Object.keys(process.env)) {
        if (!SHELL_KEYS.has(key)) {
            delete process.env[key];
        }
    }

    // Restore original values (in case something mutated them).
    for (const [key, value] of Object.entries(BASELINE_ENV)) {
        if (value === undefined) continue;
        process.env[key] = value;
    }
}

function parseDotEnvFiles() {
    const env = existsSync(".env") ? dotenv.parse(readFileSync(".env", "utf8")) : {};
    const envLocal = existsSync(".env.local") ? dotenv.parse(readFileSync(".env.local", "utf8")) : {};

    return { env, envLocal };
}

function applyEnvMap(map, { override, shellKeys }) {
    for (const [key, value] of Object.entries(map ?? {})) {
        if (shellKeys.has(key)) continue; // shell is always highest priority

        if (override || process.env[key] === undefined) {
            process.env[key] = value;
        }
    }
}

const run = async () => {
    // Ensure each restart starts from a clean env state.
    resetEnvToBaseline();

    console.log("\n▶  Starting dev server...\n");

    // Preload Infisical auth inputs from .env/.env.local without pulling in public keys yet.
    // Precedence for auth: .env.local > .env
    const { env, envLocal } = parseDotEnvFiles();
    const authEnv = Object.fromEntries(Object.entries(env).filter(([k]) => k.startsWith("INFISICAL_")));
    const authEnvLocal = Object.fromEntries(Object.entries(envLocal).filter(([k]) => k.startsWith("INFISICAL_")));
    applyEnvMap(authEnv, { override: true, shellKeys: SHELL_KEYS });
    applyEnvMap(authEnvLocal, { override: true, shellKeys: SHELL_KEYS });

    // Load public env with required precedence:
    // MOST important → least: .env.local, .env, Infisical
    // So we apply in reverse order with overwrites.
    applyEnvMap(env, { override: true, shellKeys: SHELL_KEYS });
    applyEnvMap(envLocal, { override: true, shellKeys: SHELL_KEYS });

    // infisical run --recursive -- next dev -p 5180

    const next = spawn("next dev --port 5180", {
        shell: true,
        stdio: "inherit"
    });

    const socket = spawn("tsx watch server/index.ts", {
        shell: true,
        stdio: "inherit"
    });

    next.on("close", code => {
        socket.kill();

        if (code === 0) {
            return;
        }

        console.log(`\n✖ Next finalizó con código ${code}\n`);
        process.exit(code ?? 1);
    });

    socket.on("close", code => {
        next.kill();

        if (code === 0) {
            return;
        }

        console.log(`\n✖ WebSocket finalizó con código ${code}\n`);
        process.exit(code ?? 1);
    });
};

run();
