// scripts/dist-new-version.mjs

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import packageJson from "../package.json" with { type: "json" };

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

const installerPath = path.resolve("release", `Wavyn - APP Setup ${version}.exe`);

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
    console.log("🔎 Comprobando si dev ya está integrado en master...");

    const comparison = await githubRequest(`https://api.github.com/repos/${GITHUB_REPOSITORY}/compare/master...dev`);

    console.log(`📊 Commits de dev que faltan en master: ${comparison.ahead_by}`);

    if (comparison.ahead_by === 0) {
        console.log("✅ dev ya está integrado en master. No es necesario crear otro PR.");
        return;
    }

    console.log("🔀 Creando Pull Request dev → master...");

    const pr = await githubRequest(`https://api.github.com/repos/${GITHUB_REPOSITORY}/pulls`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            title: `Release v${version}`,
            body: `Release de Wavyn-APP v${version}.`,
            head: "dev",
            base: "master"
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

    console.log(`✅ PR #${pr.number} mergeado en master.`);
}

async function uploadInstaller() {
    console.log("⬆️ Subiendo instalador al backend...");

    const stat = await fs.promises.stat(installerPath);

    const totalChunks = Math.ceil(stat.size / CHUNK_SIZE);

    console.log(`📊 Tamaño: ${(stat.size / 1024 / 1024).toFixed(1)} MB`);
    console.log(`🧩 Chunks: ${totalChunks}`);
    console.log(`📦 Tamaño por chunk: 10 MB`);

    // 1. Iniciar upload
    const startResponse = await fetch("https://bcknd.xtomanuel.dev/wavyn-app/upload/start", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${wavynAppUploadToken}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            fileName: path.basename(installerPath),
            totalChunks
        })
    });

    const startText = await startResponse.text();

    if (!startResponse.ok) {
        throw new Error(`Backend respondió HTTP ${startResponse.status}: ${startText}`);
    }

    const startData = JSON.parse(startText);

    const uploadId = startData.uploadId;

    console.log(`🆔 Upload ID: ${uploadId}`);

    // 2. Subir chunks
    const fileHandle = await fs.promises.open(installerPath, "r");

    try {
        for (let index = 0; index < totalChunks; index++) {
            const start = index * CHUNK_SIZE;
            const end = Math.min(start + CHUNK_SIZE, stat.size);
            const size = end - start;

            const buffer = Buffer.allocUnsafe(size);

            await fileHandle.read(buffer, 0, size, start);

            console.log(`⬆️ Chunk ${index + 1}/${totalChunks} ` + `(${(size / 1024 / 1024).toFixed(1)} MB)`);

            const response = await fetch("https://bcknd.xtomanuel.dev/wavyn-app/upload/chunk", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${wavynAppUploadToken}`,
                    "Content-Type": "application/octet-stream",
                    "Content-Length": String(buffer.length),
                    "X-Upload-Id": uploadId,
                    "X-Chunk-Index": String(index)
                },
                body: buffer
            });

            const text = await response.text();

            if (!response.ok) {
                throw new Error(`Error en chunk ${index}: ` + `HTTP ${response.status}: ${text}`);
            }
        }
    } finally {
        await fileHandle.close();
    }

    console.log("✅ Todos los chunks subidos.");

    // 3. Completar
    const completeResponse = await fetch("https://bcknd.xtomanuel.dev/wavyn-app/upload/complete", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${wavynAppUploadToken}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            uploadId,
            fileName: path.basename(installerPath),
            totalChunks
        })
    });

    const completeText = await completeResponse.text();

    if (!completeResponse.ok) {
        throw new Error(`Backend respondió HTTP ${completeResponse.status}: ${completeText}`);
    }

    console.log("✅ Instalador subido y reconstruido correctamente.");
}

async function verifyLastDevCommit() {
    console.log("🔎 Comprobando el último commit de dev...");

    const commits = await githubRequest(`https://api.github.com/repos/${GITHUB_REPOSITORY}/commits?sha=dev&per_page=1`);

    if (!Array.isArray(commits) || commits.length === 0) {
        throw new Error("No se encontraron commits en la rama dev.");
    }

    const commit = commits[0];

    const authorLogin = commit.author?.login ?? null;
    const commitSha = commit.sha;

    console.log(`📝 Último commit de dev: ${commitSha}`);
    console.log(`📦 Versión: ${version}`);
    console.log(`👤 Autor GitHub: ${authorLogin ?? "desconocido"}`);

    if (authorLogin !== "actions-user") {
        throw new Error(`El último commit de dev no pertenece a actions-user. Autor: ${authorLogin ?? "desconocido"}`);
    }

    console.log("✅ El último commit de dev pertenece a actions-user.");
}

async function main() {
    console.log(`🚀 Publicando Wavyn-APP v${version}...`);

    await verifyLastDevCommit();

    await mergeDevIntoMain();

    await uploadInstaller();

    console.log(`🎉 Wavyn-APP v${version} publicada correctamente.`);
}

await main();
