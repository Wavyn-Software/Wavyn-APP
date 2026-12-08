// scripts/copy-next-standalone.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const root = path.resolve(__dirname, "..");

const source = path.join(root, ".next", "standalone");
const sourceStatic = path.join(root, ".next", "static");

const destination = path.join(root, "dist", "next");
const destinationStatic = path.join(destination, ".next", "static");

if (!fs.existsSync(source)) {
    throw new Error(`No se encontró el build standalone de Next.js: ${source}`);
}

if (!fs.existsSync(sourceStatic)) {
    throw new Error(`No se encontró .next/static: ${sourceStatic}`);
}

fs.rmSync(destination, {
    recursive: true,
    force: true
});

fs.mkdirSync(destination, {
    recursive: true
});

console.log("📦 Copiando Next.js standalone...");
console.log(`   Desde: ${source}`);
console.log(`   Hasta: ${destination}`);

/**
 * ------------------------------------------------------------
 * Copia recursiva resolviendo symlinks y junctions
 * ------------------------------------------------------------
 *
 * pnpm utiliza junctions en Windows.
 *
 * Si copiamos directamente la estructura de:
 *
 *     .next/standalone
 *
 * podemos terminar conservando referencias hacia:
 *
 *     D:\GitHub\obs-streaming\node_modules\.pnpm\...
 *
 * Eso no puede ocurrir en la aplicación distribuida.
 *
 * Por eso resolvemos cualquier enlace mediante realpathSync()
 * y copiamos físicamente el contenido.
 */
const rootPnpm = path.join(root, "node_modules", ".pnpm");
const standalonePnpm = path.join(source, "node_modules", ".pnpm");

/**
 * Los enlaces del standalone apuntan al paquete COMPLETO de node_modules/.pnpm
 * del proyecto, pero Next ya deja dentro de .next/standalone/node_modules/.pnpm
 * una copia con solo los archivos que necesita en ejecución (output tracing).
 *
 * Copiar el paquete completo multiplicaba los archivos del instalador
 * (p. ej. `next` pasaba de ~1.200 archivos a ~8.500), y la copia de archivos
 * durante la instalación tardaba mucho más. Si existe la copia reducida, se usa.
 */
function resolveTracedPath(realPath) {
    const relative = path.relative(rootPnpm, realPath);

    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
        return realPath;
    }

    const traced = path.join(standalonePnpm, relative);

    if (fs.existsSync(traced) && !fs.lstatSync(traced).isSymbolicLink()) {
        return traced;
    }

    return realPath;
}

function copyRecursive(sourcePath, destinationPath) {
    const stat = fs.lstatSync(sourcePath);

    /**
     * Symlink / junction
     */
    if (stat.isSymbolicLink()) {
        const realPath = resolveTracedPath(fs.realpathSync(sourcePath));

        copyRecursive(realPath, destinationPath);
        return;
    }

    /**
     * Directorio
     */
    if (stat.isDirectory()) {
        fs.mkdirSync(destinationPath, {
            recursive: true
        });

        for (const entry of fs.readdirSync(sourcePath)) {
            copyRecursive(path.join(sourcePath, entry), path.join(destinationPath, entry));
        }

        return;
    }

    /**
     * Archivo
     */
    fs.mkdirSync(path.dirname(destinationPath), {
        recursive: true
    });

    fs.copyFileSync(sourcePath, destinationPath);
}

/**
 * ------------------------------------------------------------
 * Copiar Next.js standalone
 * ------------------------------------------------------------
 */

copyRecursive(source, destination);

/**
 * ------------------------------------------------------------
 * COPIAR .next/static
 * ------------------------------------------------------------
 *
 * IMPORTANTE:
 *
 * Next.js standalone NO copia automáticamente:
 *
 *     .next/static
 *
 * Por tanto debemos copiarlo desde el build original:
 *
 *     .next/static
 *
 * hacia:
 *
 *     dist/next/.next/static
 *
 * Esto contiene los archivos estáticos generados por Next:
 *
 * - CSS
 * - JS
 * - chunks
 * - fonts generadas
 * - assets estáticos del build
 * - etc.
 */

console.log("");
console.log("🎨 Copiando archivos estáticos de Next.js...");
console.log(`   Desde: ${sourceStatic}`);
console.log(`   Hasta: ${destinationStatic}`);

fs.mkdirSync(path.dirname(destinationStatic), {
    recursive: true
});

copyRecursive(sourceStatic, destinationStatic);

console.log("✅ .next/static copiado correctamente.");

/**
 * ------------------------------------------------------------
 * Materializar dependencias pnpm
 * ------------------------------------------------------------
 *
 * Next standalone + pnpm puede generar:
 *
 *     node_modules/.pnpm/...
 *
 * y:
 *
 *     node_modules/.pnpm/node_modules/...
 *
 * Node necesita poder resolver directamente:
 *
 *     node_modules/next
 *     node_modules/react
 *     node_modules/react-dom
 *     node_modules/@next/env
 *     node_modules/@swc/helpers
 *
 * Por eso materializamos el contenido de:
 *
 *     node_modules/.pnpm/node_modules
 *
 * dentro de:
 *
 *     node_modules
 *
 * manteniendo también la estructura .pnpm.
 */

const standaloneNodeModules = path.join(destination, "node_modules");

const pnpmNodeModules = path.join(standaloneNodeModules, ".pnpm", "node_modules");

if (fs.existsSync(pnpmNodeModules)) {
    console.log("");
    console.log("📦 Materializando dependencias pnpm...");
    console.log(`   Desde: ${pnpmNodeModules}`);
    console.log(`   Hasta: ${standaloneNodeModules}`);

    for (const entry of fs.readdirSync(pnpmNodeModules)) {
        const sourceEntry = path.join(pnpmNodeModules, entry);

        const destinationEntry = path.join(standaloneNodeModules, entry);

        /**
         * Si el paquete completo ya existe, no lo copiamos otra vez.
         */
        if (fs.existsSync(destinationEntry)) {
            console.log(`   ↪ Ya existe: ${entry}`);
            continue;
        }

        console.log(`   📦 Copiando: ${entry}`);

        copyRecursive(sourceEntry, destinationEntry);
    }
} else {
    console.log("");
    console.log("ℹ️ No existe .pnpm/node_modules dentro del standalone.");
}

/**
 * ------------------------------------------------------------
 * Asegurar paquetes críticos de Next.js
 * ------------------------------------------------------------
 */

const requiredPackages = ["next", "react", "react-dom", "@next/env", "@swc/helpers", "styled-jsx", "sharp", "better-sqlite3"];

function findPackageSource(packageName) {
    const packageParts = packageName.split("/");

    // Primero, la copia reducida del standalone (solo los archivos que Next necesita).
    if (fs.existsSync(standalonePnpm)) {
        for (const entry of fs.readdirSync(standalonePnpm)) {
            const candidate = path.join(standalonePnpm, entry, "node_modules", ...packageParts);

            if (fs.existsSync(candidate) && !fs.lstatSync(candidate).isSymbolicLink()) {
                return candidate;
            }
        }
    }

    const candidates = [
        path.join(standaloneNodeModules, ".pnpm", "node_modules", ...packageParts),
        path.join(root, "node_modules", ...packageParts)
    ];

    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
            return resolveTracedPath(fs.realpathSync(candidate));
        }
    }

    const pnpmStore = path.join(root, "node_modules", ".pnpm");

    if (fs.existsSync(pnpmStore)) {
        for (const entry of fs.readdirSync(pnpmStore)) {
            const candidate = path.join(pnpmStore, entry, "node_modules", ...packageParts);

            if (fs.existsSync(candidate)) {
                return candidate;
            }
        }
    }

    return null;
}

console.log("");
console.log("📦 Asegurando paquetes críticos de Next.js...");

for (const packageName of requiredPackages) {
    const packageParts = packageName.split("/");

    const destinationPackage = path.join(standaloneNodeModules, ...packageParts);

    if (fs.existsSync(destinationPackage)) {
        console.log(`   ✅ ${packageName} ya está disponible`);
        continue;
    }

    const sourcePackage = findPackageSource(packageName);

    if (sourcePackage) {
        console.log(`   📦 Materializando ${packageName}...`);
        console.log(`      Desde: ${sourcePackage}`);
        console.log(`      Hasta: ${destinationPackage}`);

        copyRecursive(sourcePackage, destinationPackage);

        continue;
    }

    console.warn(`   ⚠️ No se encontró ${packageName}`);
}

/**
 * ------------------------------------------------------------
 * Materializar el resto de paquetes que Next.js incluyó
 * ------------------------------------------------------------
 *
 * Next.js deja en .next/standalone/node_modules/.pnpm solo los archivos que el
 * servidor necesita al ejecutarse, también de paquetes que no están en
 * requiredPackages: por ejemplo @sentry/nextjs/orchestrion-runtime/register, que
 * piden todas las rutas de la API, y sus dependencias. Como .pnpm se borra a
 * continuación, se sacan todos a node_modules; sin esto, las rutas de la API de
 * la app instalada respondían 500 (Cannot find module).
 */

function tracedPackages() {
    const packages = new Map();

    if (!fs.existsSync(standalonePnpm)) {
        return packages;
    }

    for (const entry of fs.readdirSync(standalonePnpm)) {
        const entryNodeModules = path.join(standalonePnpm, entry, "node_modules");

        if (entry === "node_modules" || !fs.existsSync(entryNodeModules)) {
            continue;
        }

        for (const name of fs.readdirSync(entryNodeModules)) {
            const names = name.startsWith("@")
                ? fs.readdirSync(path.join(entryNodeModules, name)).map(scoped => `${name}/${scoped}`)
                : [name];

            for (const packageName of names) {
                const packagePath = path.join(entryNodeModules, ...packageName.split("/"));

                // Los enlaces apuntan a las dependencias de cada paquete: el paquete real es la carpeta
                if (!packages.has(packageName) && !fs.lstatSync(packagePath).isSymbolicLink()) {
                    packages.set(packageName, packagePath);
                }
            }
        }
    }

    return packages;
}

console.log("");
console.log("📦 Materializando el resto de paquetes incluidos por Next.js...");

for (const [packageName, sourcePackage] of tracedPackages()) {
    const destinationPackage = path.join(standaloneNodeModules, ...packageName.split("/"));

    if (fs.existsSync(destinationPackage)) {
        continue;
    }

    console.log(`   📦 ${packageName}`);

    copyRecursive(sourcePackage, destinationPackage);
}

/**
 * ------------------------------------------------------------
 * Eliminar node_modules/.pnpm
 * ------------------------------------------------------------
 *
 * Con los paquetes ya materializados en node_modules, Node nunca resuelve
 * nada dentro de .pnpm: era una segunda copia de cada paquete (más de la
 * mitad de los archivos) que solo alargaba la instalación.
 */

fs.rmSync(path.join(standaloneNodeModules, ".pnpm"), {
    recursive: true,
    force: true
});

console.log("");
console.log("🧹 Eliminada la copia duplicada node_modules/.pnpm");

/**
 * ------------------------------------------------------------
 * Comprobar dependencias críticas
 * ------------------------------------------------------------
 */

console.log("");
console.log("🔎 Comprobando dependencias críticas...");

for (const packageName of requiredPackages) {
    const packagePath = path.join(standaloneNodeModules, ...packageName.split("/"));

    if (!fs.existsSync(packagePath)) {
        console.warn(`❌ Falta dependencia: ${packageName}`);

        continue;
    }

    console.log(`✅ Dependencia disponible: ${packageName}`);
}

/**
 * ------------------------------------------------------------
 * Verificación adicional de archivos importantes
 * ------------------------------------------------------------
 */

/**
 * El binario nativo de better-sqlite3: el compilado en este equipo (build/Release) o, desde better-sqlite3 13, el
 * precompilado que trae para la plataforma (prebuilds/<plataforma>-<arquitectura>.node), el que carga si no hay otro.
 */
function betterSqliteNative() {
    const packagePath = path.join(standaloneNodeModules, "better-sqlite3");
    const candidates = [
        path.join(packagePath, "build", "Release", "better_sqlite3.node"),
        path.join(packagePath, "prebuilds", `${process.platform}-${process.arch}.node`)
    ];

    return candidates.find(candidate => fs.existsSync(candidate)) ?? candidates[0];
}

const importantPaths = [
    ["server.js", path.join(destination, "server.js")],
    [".next/static", destinationStatic],
    ["next", path.join(standaloneNodeModules, "next")],
    ["@next/env", path.join(standaloneNodeModules, "@next", "env")],
    ["react", path.join(standaloneNodeModules, "react")],
    ["react-dom", path.join(standaloneNodeModules, "react-dom")],
    ["@swc/helpers", path.join(standaloneNodeModules, "@swc", "helpers")],
    ["styled-jsx", path.join(standaloneNodeModules, "styled-jsx")],
    ["sharp", path.join(standaloneNodeModules, "sharp")],
    ["better-sqlite3", path.join(standaloneNodeModules, "better-sqlite3")],
    ["@sentry/nextjs", path.join(standaloneNodeModules, "@sentry", "nextjs", "build", "orchestrion-runtime", "register.js")],
    ["better-sqlite3 native", betterSqliteNative()]
];

console.log("");
console.log("🔎 Verificación final:");

for (const [name, targetPath] of importantPaths) {
    if (fs.existsSync(targetPath)) {
        console.log(`✅ ${name}: ${targetPath}`);
    } else {
        console.warn(`❌ ${name}: NO ENCONTRADO`);
    }
}

/**
 * ------------------------------------------------------------
 * Comprobar que las dependencias directas no sean junctions
 * ------------------------------------------------------------
 */

console.log("");
console.log("🔎 Comprobando enlaces de dependencias...");

for (const packageName of requiredPackages) {
    const packagePath = path.join(standaloneNodeModules, ...packageName.split("/"));

    if (!fs.existsSync(packagePath)) {
        continue;
    }

    const stat = fs.lstatSync(packagePath);

    if (stat.isSymbolicLink()) {
        console.warn(`⚠️ ${packageName} sigue siendo un enlace: ${packagePath}`);
    } else {
        console.log(`✅ ${packageName} está materializado físicamente`);
    }
}

/**
 * ------------------------------------------------------------
 * Verificación de estructura final
 * ------------------------------------------------------------
 */

console.log("");
console.log("🔎 Comprobación de estructura final...");

const resolutionChecks = [
    ["next", path.join(standaloneNodeModules, "next", "dist", "server", "next.js")],
    ["@next/env", path.join(standaloneNodeModules, "@next", "env", "dist", "index.js")],
    ["react", path.join(standaloneNodeModules, "react", "index.js")],
    ["react-dom", path.join(standaloneNodeModules, "react-dom", "index.js")],
    ["better-sqlite3", path.join(standaloneNodeModules, "better-sqlite3", "lib", "index.js")],
    ["better-sqlite3 native", betterSqliteNative()],
    [".next/static", destinationStatic]
];

for (const [name, filePath] of resolutionChecks) {
    if (fs.existsSync(filePath)) {
        console.log(`✅ ${name}: ${filePath}`);
    } else {
        console.warn(`⚠️ ${name}: no se encontró ${filePath}`);
    }
}

/**
 * ------------------------------------------------------------
 * Comprobar que .next/static tenga contenido
 * ------------------------------------------------------------
 */

console.log("");
console.log("🔎 Comprobando contenido de .next/static...");

if (fs.existsSync(destinationStatic)) {
    const staticEntries = fs.readdirSync(destinationStatic, {
        withFileTypes: true
    });

    console.log(`✅ .next/static contiene ${staticEntries.length} elementos`);

    for (const entry of staticEntries.slice(0, 10)) {
        console.log(`   ├─ ${entry.name}`);
    }

    if (staticEntries.length > 10) {
        console.log(`   └─ ... y ${staticEntries.length - 10} elementos más`);
    }
} else {
    console.error("❌ ERROR: .next/static no existe en el destino.");
}

/**
 * ------------------------------------------------------------
 * Resultado
 * ------------------------------------------------------------
 */

console.log("");
console.log("========================================");
console.log("✅ Next.js standalone preparado.");
console.log("========================================");

console.log(`📂 ${destination}`);

console.log(`🚀 server.js: ${path.join(destination, "server.js")}`);

console.log(`🎨 static: ${destinationStatic}`);

console.log(`📦 next: ${path.join(standaloneNodeModules, "next")}`);

console.log(`📦 @next/env: ${path.join(standaloneNodeModules, "@next", "env")}`);
