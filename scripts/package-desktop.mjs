/**
 * Packages the desktop app: the page (pnpm build, build/client), the server (scripts/build-server.mjs, dist/runtime), the
 * exe (desktop/, cargo build --release) and the icons, into release/"Wavyn - APP Setup X.Y.Z.exe" with NSIS
 * (installer/wavyn.nsi).
 *
 * --installer-only: only the installer, from the page, the server and the exe already built.
 *
 * makensis is looked up in MAKENSIS, the PATH, the NSIS installation (winget install NSIS.NSIS) and the cache of
 * electron-builder, which installed it until 1.7.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

const APP_EXE = "Wavyn - APP.exe";
const stage = path.join(root, "dist", "desktop");
const releaseDirectory = path.join(root, "release");
const installer = path.join(releaseDirectory, `Wavyn - APP Setup ${version}.exe`);
const installerOnly = process.argv.includes("--installer-only");

function run(command, args, options = {}) {
    const result = spawnSync(command, args, { cwd: root, stdio: "inherit", ...options });
    if (result.status !== 0) throw new Error(`${path.basename(command)} ${args.join(" ")} ha fallado.`);
}

/** cargo of rustup, also when the terminal was opened before installing it. */
function findCargo() {
    const rustup = path.join(os.homedir(), ".cargo", "bin", "cargo.exe");
    return fs.existsSync(rustup) ? rustup : "cargo";
}

function findMakensis() {
    const candidates = [process.env.MAKENSIS];
    try {
        candidates.push(...execFileSync("where.exe", ["makensis"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split(/\r?\n/));
    } catch {
        // Not in the PATH
    }
    for (const programFiles of [process.env["ProgramFiles(x86)"], process.env.ProgramFiles]) {
        if (programFiles) candidates.push(path.join(programFiles, "NSIS", "makensis.exe"));
    }
    // electron-builder/Cache/nsis/nsis-<version>/makensis.exe (and older layouts)
    const cache = path.join(process.env.LOCALAPPDATA ?? "", "electron-builder", "Cache");
    for (const folder of [cache, path.join(cache, "nsis")]) {
        if (!fs.existsSync(folder)) continue;
        for (const name of fs.readdirSync(folder).filter(n => /^nsis-\d/.test(n)).sort().reverse()) {
            const nsis = path.join(folder, name);
            candidates.push(path.join(nsis, "makensis.exe"), path.join(nsis, "Bin", "makensis.exe"));
            for (const entry of fs.readdirSync(nsis)) candidates.push(path.join(nsis, entry, "makensis.exe"));
        }
    }
    const found = candidates.map(candidate => candidate?.trim()).find(candidate => candidate && fs.existsSync(candidate));
    if (!found) throw new Error("No se ha encontrado makensis. Instala NSIS (winget install NSIS.NSIS) o indica su ruta en MAKENSIS.");
    return found;
}

console.log(`📦 Empaquetando Wavyn - APP v${version}`);

if (!installerOnly) {
    console.log("🌐 Compilando la página...");
    run(process.execPath, [path.join(root, "node_modules", "@react-router", "dev", "bin.cjs"), "build"]);

    console.log("🟢 Empaquetando el servidor...");
    run(process.execPath, [path.join(root, "scripts", "build-server.mjs")]);

    console.log("🦀 Compilando la aplicación...");
    run(findCargo(), ["build", "--release", "--locked"], { cwd: path.join(root, "desktop") });
}

console.log("📁 Preparando los archivos...");
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
fs.copyFileSync(path.join(root, "desktop", "target", "release", "wavyn.exe"), path.join(stage, APP_EXE));
fs.cpSync(path.join(root, "build", "client"), path.join(stage, "web"), { recursive: true });
fs.cpSync(path.join(root, "icons"), path.join(stage, "icons"), { recursive: true });
fs.cpSync(path.join(root, "dist", "runtime"), path.join(stage, "runtime"), { recursive: true });

console.log("🛠️ Creando el instalador...");
fs.mkdirSync(releaseDirectory, { recursive: true });
run(findMakensis(), ["/V2", `/DVERSION=${version}`, `/DSOURCE=${stage}`, `/DOUTFILE=${installer}`, path.join(root, "installer", "wavyn.nsi")]);

// The version packaged: dist-new-version.mjs stops if package.json changed meanwhile
fs.writeFileSync(path.join(releaseDirectory, "latest.yml"), `version: ${version}\n`);

console.log(`✅ Instalador: ${installer}`);
