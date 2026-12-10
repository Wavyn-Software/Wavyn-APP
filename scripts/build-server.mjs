/**
 * Builds the server of the app for the installer, into dist/runtime (runtime\ next to the exe, desktop/src/backend.rs):
 *
 * - server/index.js: the server (server/index.ts, with the API routes and the code of shared/ and config/) in one file.
 * - server/node_modules: the dependencies of server/package.json, which aren't bundled (better-sqlite3 is native).
 * - node.exe: the Node.js that runs this script.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const runtime = path.join(root, "dist", "runtime");
const serverOutput = path.join(runtime, "server");
const serverNodeModules = path.join(root, "server", "node_modules");

const serverPackage = JSON.parse(fs.readFileSync(path.join(root, "server", "package.json"), "utf8"));
const external = Object.keys(serverPackage.dependencies ?? {});

fs.rmSync(runtime, { recursive: true, force: true });
fs.mkdirSync(serverOutput, { recursive: true });

console.log("📦 Empaquetando el servidor...");

await build({
    entryPoints: [path.join(root, "server", "index.ts")],
    outfile: path.join(serverOutput, "index.js"),
    bundle: true,
    platform: "node",
    target: "node24",
    // CommonJS, as tsx runs it in development (server/sentry.ts uses __filename)
    format: "cjs",
    tsconfig: path.join(root, "server", "tsconfig.json"),
    external,
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "warning"
});

fs.writeFileSync(path.join(serverOutput, "package.json"), `${JSON.stringify({ type: "commonjs", private: true }, null, 4)}\n`);

/** The folder of a package resolved from another one (with pnpm they aren't all in server/node_modules). */
function packageRoot(name, fromDirectory) {
    let resolved;
    try {
        resolved = createRequire(path.join(fromDirectory, "__resolver__.js")).resolve(`${name}/package.json`);
    } catch {
        try {
            resolved = createRequire(path.join(fromDirectory, "__resolver__.js")).resolve(name);
        } catch {
            return null;
        }
    }
    let current = path.dirname(resolved);
    while (current !== path.dirname(current)) {
        const manifest = path.join(current, "package.json");
        if (fs.existsSync(manifest) && JSON.parse(fs.readFileSync(manifest, "utf8")).name === name) return current;
        current = path.dirname(current);
    }
    return null;
}

const copied = new Set();

/** Copies a package and its dependencies into dist/runtime/server/node_modules. */
function copyPackage(name, fromDirectory, optional = false) {
    if (copied.has(name)) return;
    const source = packageRoot(name, fromDirectory);
    if (!source) {
        if (!optional) console.warn(`⚠️ No se pudo resolver ${name} desde ${fromDirectory}`);
        return;
    }
    copied.add(name);
    const manifest = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"));
    fs.cpSync(source, path.join(serverOutput, "node_modules", name), {
        recursive: true,
        dereference: true,
        // Its own node_modules come from their own resolution; the C++ sources of better-sqlite3 aren't needed
        filter: file => {
            const parts = path.relative(source, file).split(path.sep);
            if (parts[0] === "node_modules") return false;
            if (name !== "better-sqlite3") return true;
            // Only the native module of this PC (prebuilds/win32-x64.node)
            if (parts[0] === "prebuilds" && parts[1]) return parts[1] === `${process.platform}-${process.arch}.node`;
            return parts[0] !== "deps" && parts[0] !== "src";
        }
    });
    for (const dependency of Object.keys(manifest.dependencies ?? {})) copyPackage(dependency, source);
    for (const dependency of Object.keys(manifest.optionalDependencies ?? {})) copyPackage(dependency, source, true);
}

for (const dependency of external) copyPackage(dependency, serverNodeModules);
console.log(`📦 ${copied.size} dependencias copiadas.`);

fs.copyFileSync(process.execPath, path.join(runtime, "node.exe"));
console.log(`🟢 Node.js ${process.version} copiado.`);

console.log(`✅ Servidor en ${runtime}`);
