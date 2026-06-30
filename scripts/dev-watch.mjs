/**
 * Wrapper that runs `pnpm dev` and automatically restarts it when the process
 * exits with code 0 (e.g. triggered by /api/dev-restart to reload Infisical secrets).
 * Exit with code 1 (crash) stops the loop so errors are not hidden.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

import { InfisicalSDK } from "@infisical/sdk";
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

async function loadInfisicalPublicEnv() {
    const siteUrl = process.env.INFISICAL_URL ?? "";
    const clientId = process.env.INFISICAL_CLIENT_ID ?? "";
    const clientSecret = process.env.INFISICAL_CLIENT_SECRET ?? "";
    const projectId = process.env.INFISICAL_PROJECT_ID ?? "";
    const environment = process.env.INFISICAL_ENVIRONMENT ?? "";

    if (!siteUrl || !clientId || !clientSecret || !projectId || !environment) {
        return;
    }

    try {
        const client = new InfisicalSDK({ siteUrl });
        await client.auth().universalAuth.login({ clientId, clientSecret });

        const { secrets } = await client.secrets().listSecrets({ environment, projectId, recursive: true });

        const result = {};
        for (const s of secrets ?? []) {
            const key = s?.secretKey;
            if (!key?.startsWith("NEXT_PUBLIC_")) continue;
            result[key] = s.secretValue;
        }

        return result;
    } catch (err) {
        // Keep dev server usable even if Infisical is down/misconfigured.
        const msg = err?.message ?? String(err);
        console.warn("Infisical public env preload failed:", msg);
        return {};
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
    const infisicalPublic = await loadInfisicalPublicEnv();
    applyEnvMap(infisicalPublic, { override: false, shellKeys: SHELL_KEYS });
    applyEnvMap(env, { override: true, shellKeys: SHELL_KEYS });
    applyEnvMap(envLocal, { override: true, shellKeys: SHELL_KEYS });

    // infisical run --recursive -- next dev -p 5173

    const child = spawn("next dev --port 5173", {
        stdio: "inherit",
        shell: true
    });

    child.on("close", code => {
        if (code === 0) {
            // console.log("\n↺  Dev server exited cleanly — restarting...\n");
            // run();
        } else {
            console.log(`\n✖  Dev server exited with code ${code} — stopping.\n`);
            process.exit(code ?? 1);
        }
    });
};

run();
