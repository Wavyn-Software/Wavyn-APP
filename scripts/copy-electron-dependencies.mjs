import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");

const sourceNodeModules = path.join(root, "server", "node_modules");
const destinationElectron = path.join(root, "dist", "electron");
const destinationNodeModules = path.join(destinationElectron, "node_modules");

const sourceNodeExecutable = process.execPath;
const destinationNodeExecutable = path.join(destinationElectron, "node.exe");

if (!fs.existsSync(sourceNodeModules)) {
    throw new Error(`No se encontró server/node_modules: ${sourceNodeModules}`);
}

fs.rmSync(destinationNodeModules, {
    recursive: true,
    force: true
});

fs.mkdirSync(destinationNodeModules, {
    recursive: true
});

/**
 * Resuelve una dependencia desde el contexto de un paquete concreto.
 *
 * Esto es importante con pnpm porque las dependencias pueden no existir
 * físicamente en server/node_modules/<dependency>.
 */
function resolveDependency(name, fromDirectory) {
    try {
        const fakeFile = path.join(fromDirectory, "__resolver__.js");
        const require = createRequire(fakeFile);

        return require.resolve(name);
    } catch {
        return null;
    }
}

/**
 * Obtiene el directorio raíz del paquete a partir de un archivo resuelto.
 */
function findPackageRoot(resolvedFile) {
    let current = path.dirname(resolvedFile);

    while (current !== path.dirname(current)) {
        const packageJson = path.join(current, "package.json");

        if (fs.existsSync(packageJson)) {
            return current;
        }

        current = path.dirname(current);
    }

    return null;
}

/**
 * Copia un paquete completo y sus dependencias.
 */
const copied = new Set();

function copyPackage(name, fromDirectory) {
    const resolved = resolveDependency(name, fromDirectory);

    if (!resolved) {
        console.warn(`⚠️ No se pudo resolver ${name} desde ${fromDirectory}`);
        return;
    }

    const packageRoot = findPackageRoot(resolved);

    if (!packageRoot) {
        console.warn(`⚠️ No se pudo encontrar package.json para ${name}`);
        return;
    }

    const packageJsonPath = path.join(packageRoot, "package.json");
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));

    const packageName = packageJson.name;

    if (!packageName) {
        console.warn(`⚠️ El paquete ${name} no tiene nombre en package.json`);
        return;
    }

    if (copied.has(packageName)) {
        return;
    }

    copied.add(packageName);

    const destination = path.join(destinationNodeModules, packageName);

    console.log(`📦 Copiando: ${packageName}@${packageJson.version ?? "unknown"}`);

    fs.cpSync(packageRoot, destination, {
        recursive: true,
        dereference: true
    });

    /**
     * Resolver las dependencias del paquete desde SU propio contexto.
     */
    const dependencies = {
        ...(packageJson.dependencies ?? {}),
        ...(packageJson.optionalDependencies ?? {})
    };

    for (const dependency of Object.keys(dependencies)) {
        copyPackage(dependency, packageRoot);
    }
}

/**
 * Dependencias directas del servidor.
 */
const serverPackagePath = path.join(root, "server", "package.json");
const serverPackage = JSON.parse(fs.readFileSync(serverPackagePath, "utf8"));

const dependencies = Object.keys(serverPackage.dependencies ?? {});

console.log(`📦 Resolviendo ${dependencies.length} dependencias directas del servidor...`);

for (const dependency of dependencies) {
    copyPackage(dependency, sourceNodeModules);
}

console.log("");

console.log(`✅ ${copied.size} dependencias copiadas a:`);
console.log(destinationNodeModules);

/**
 * Copiar directorios compartidos necesarios por el backend.
 */
const directoriesToCopy = ["public"];

for (const directory of directoriesToCopy) {
    const source = path.join(root, directory);
    const destination = path.join(root, "dist", "electron", directory);

    if (!fs.existsSync(source)) {
        console.warn(`⚠️ No existe ${directory}: ${source}`);
        continue;
    }

    fs.rmSync(destination, {
        recursive: true,
        force: true
    });

    fs.cpSync(source, destination, {
        recursive: true,
        dereference: true
    });

    console.log(`📁 Copiado: ${directory}`);
}

/**
 * Copiar Node.js incluido en la aplicación.
 */
if (process.platform === "win32") {
    console.log(`🟢 Copiando Node.js: ${sourceNodeExecutable}`);

    fs.copyFileSync(sourceNodeExecutable, destinationNodeExecutable);

    console.log(`✅ Node.js copiado a: ${destinationNodeExecutable}`);
}
