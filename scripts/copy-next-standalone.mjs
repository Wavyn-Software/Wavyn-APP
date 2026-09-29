import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const root = path.resolve(__dirname, "..");

const source = path.join(root, ".next", "standalone");
const destination = path.join(root, "dist", "next");

if (!fs.existsSync(source)) {
    throw new Error(`No se encontró el build standalone de Next.js: ${source}`);
}

fs.rmSync(destination, {
    recursive: true,
    force: true
});

fs.mkdirSync(destination, {
    recursive: true
});

fs.cpSync(source, destination, {
    recursive: true,
    dereference: true
});

/**
 * Dependencias que pueden no quedar incluidas correctamente
 * por el tracing de Next.js standalone.
 */
const extraDependencies = ["@swc/helpers"];

for (const dependency of extraDependencies) {
    const sourceDependency = path.join(root, "node_modules", dependency);

    const destinationDependency = path.join(destination, "node_modules", dependency);

    if (!fs.existsSync(sourceDependency)) {
        throw new Error(`No se encontró la dependencia requerida: ${sourceDependency}`);
    }

    if (fs.existsSync(destinationDependency)) {
        console.log(`📦 Dependencia ya incluida en standalone: ${dependency}`);
        continue;
    }

    fs.mkdirSync(path.dirname(destinationDependency), {
        recursive: true
    });

    fs.cpSync(sourceDependency, destinationDependency, {
        recursive: true,
        dereference: true
    });

    console.log(`📦 Dependencia adicional copiada: ${dependency}`);
}

console.log(`📦 Next.js standalone copiado: ${destination}`);
