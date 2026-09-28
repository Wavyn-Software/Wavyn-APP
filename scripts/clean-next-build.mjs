import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const root = path.resolve(__dirname, "..");

const directories = [path.join(root, ".next"), path.join(root, "dist", "next")];

for (const directory of directories) {
    if (!fs.existsSync(directory)) {
        console.log(`🧹 No existe: ${directory}`);
        continue;
    }

    fs.rmSync(directory, {
        recursive: true,
        force: true
    });

    console.log(`🧹 Eliminado: ${directory}`);
}

console.log("✅ Limpieza completada.");
