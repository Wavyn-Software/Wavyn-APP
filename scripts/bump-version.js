#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Obtener el tipo de bump desde argumentos de línea de comandos
const bumpType = process.argv[2] || "patch";

// Validar tipo de bump
if (!["major", "minor", "patch"].includes(bumpType)) {
    console.error("❌ Tipo de bump inválido. Usa: major, minor, o patch");
    console.log("Uso: npm run version:bump [major|minor|patch]");
    console.log("Ejemplo: npm run version:bump minor");
    process.exit(1);
}

const packageJsonPath = join(__dirname, "../package.json");
const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

const currentVersion = packageJson.version;
const versionParts = currentVersion.split(".").map(Number);

// Incrementar versión según el tipo
switch (bumpType) {
    case "major":
        versionParts[0] += 1;
        versionParts[1] = 0;
        versionParts[2] = 0;
        break;
    case "minor":
        versionParts[1] += 1;
        versionParts[2] = 0;
        break;
    default: // patch
        versionParts[2] += 1;
        break;
}

const newVersion = versionParts.join(".");
packageJson.version = newVersion;

// Actualizar package.json
writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 4)}\n`);

// Actualizar README.md
const readmePath = join(__dirname, "../README.md");
try {
    const readmeContent = readFileSync(readmePath, "utf8");
    const updatedReadme = readmeContent.replaceAll(/version-\d+\.\d+\.\d+/g, `version-${newVersion}`);
    writeFileSync(readmePath, updatedReadme);
    console.log("✅ README.md actualizado");
} catch (error) {
    console.warn("⚠️  No se pudo actualizar README.md:", error.message);
}

// Actualizar archivo de versión para la app
const versionFilePath = join(__dirname, "../src/utils/version.ts");
try {
    const versionFileContent = `// Archivo de versión generado automáticamente
declare const __APP_VERSION__: string;

export const VERSION = __APP_VERSION__;

export const getVersionInfo = () => {
    return {
        version: VERSION,
        fullVersion: \`v\${VERSION}\`,
        buildDate: new Date().toISOString(),
        commitHash: process.env.GITHUB_SHA || 'local'
    };
};

// Para desarrollo local
export const DEV_VERSION = "${newVersion}";
`;
    writeFileSync(versionFilePath, versionFileContent);
    console.log("✅ Archivo de versión actualizado");
} catch (error) {
    console.warn("⚠️  No se pudo actualizar archivo de versión:", error.message);
}

const icons = { major: "🚨", minor: "✨", patch: "🔧" };
const types = { major: "MAJOR", minor: "MINOR", patch: "PATCH" };

console.log(`${icons[bumpType]} ${types[bumpType]}: Versión actualizada de ${currentVersion} a ${newVersion}`);
console.log(`📦 Nueva versión: v${newVersion}`);
console.log("📁 Archivos actualizados:");
console.log("   - package.json");
console.log("   - README.md");
console.log("   - src/utils/version.ts");
