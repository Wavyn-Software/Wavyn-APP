// scripts/dist-new-version.mjs

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import packageJson from "../package.json";

const wavynAppUploadToken = process.env.WAVYN_APP_UPLOAD_TOKEN;
const wavynAppGithubToken = process.env.WAVYN_APP_GITHUB_TOKEN;

const GITHUB_REPOSITORY = execFileSync("git", ["config", "--get", "remote.origin.url"], { encoding: "utf8" })
    .trim()
    .replace(/^git@github\.com:/, "")
    .replace(/^https:\/\/github\.com\//, "")
    .replace(/\.git$/, "");

if (!wavynAppGithubToken) {
    throw new Error("Falta WAVYN_APP_GITHUB_TOKEN.");
}

if (!wavynAppUploadToken) {
    throw new Error("Falta WAVYN_APP_UPLOAD_TOKEN.");
}

const version = packageJson.version;

if (!version) {
    throw new Error("No se ha encontrado la versión en package.json.");
}

const installerPath = path.resolve("dist", `Wavyn-APP Setup ${version}.exe`);

if (!fs.existsSync(installerPath)) {
    throw new Error(`No se ha encontrado el instalador: ${installerPath}`);
}

console.log(`📦 Versión: ${version}`);
console.log(`📁 Instalador: ${installerPath}`);

const githubHeaders = {
    Authorization: `Bearer ${wavynAppGithubToken}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
};

async function githubRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...githubHeaders,
            ...(options.headers ?? {})
        }
    });

    const text = await response.text();

    let data;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }

    if (!response.ok) {
        throw new Error(`GitHub HTTP ${response.status}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
    }

    return data;
}

async function mergeDevIntoMain() {
    console.log("🔀 Creando Pull Request dev → main...");

    const pr = await githubRequest(`https://api.github.com/repos/${GITHUB_REPOSITORY}/pulls`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            title: `Release v${version}`,
            body: `Release de Wavyn-APP v${version}.`,
            head: "dev",
            base: "main"
        })
    });

    console.log(`✅ Pull Request creado: #${pr.number}`);

    console.log(`🔀 Haciendo merge del PR #${pr.number}...`);

    const merge = await githubRequest(`https://api.github.com/repos/${GITHUB_REPOSITORY}/pulls/${pr.number}/merge`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            merge_method: "merge"
        })
    });

    if (!merge.merged) {
        throw new Error(`GitHub no pudo hacer merge del PR: ${merge.message}`);
    }

    console.log(`✅ PR #${pr.number} mergeado en main.`);
}

async function uploadInstaller() {
    console.log("⬆️ Subiendo instalador al backend...");

    const file = await fs.promises.readFile(installerPath);

    const response = await fetch("https://bcknd.xtomanuel.dev/wavyn-app/upload", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${wavynAppUploadToken}`,
            "Content-Type": "application/octet-stream",
            "Content-Length": String(file.length),
            "X-Wavyn-Version": version,
            "X-Wavyn-Filename": path.basename(installerPath)
        },
        body: file
    });

    const text = await response.text();

    if (!response.ok) {
        throw new Error(`Backend respondió HTTP ${response.status}: ${text}`);
    }

    console.log("✅ Instalador subido correctamente.");
}

async function main() {
    const packageJsonPath = path.resolve("package.json");
    const packageJsonUpdated = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));

    if (version !== packageJsonUpdated.version) {
        throw new Error(
            `La versión en package.json (${packageJsonUpdated.version}) no coincide con la versión detectada (${version}).`
        );
    }

    console.log(`🚀 Publicando Wavyn-APP v${version}...`);

    await mergeDevIntoMain();

    await uploadInstaller();

    console.log(`🎉 Wavyn-APP v${version} publicada correctamente.`);
}

await main();
