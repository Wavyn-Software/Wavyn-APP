// scripts/fix-electron-import.mjs - Fix Electron package import after tsc-alias

import { cpSync, readFileSync, writeFileSync } from "node:fs";

const file = "dist/electron/electron/main-dev.js";

const iconsSource = "icons";
const iconsDestination = "dist/electron/electron/icons";

let content = readFileSync(file, "utf8");

content = content.replace('require("../electron")', 'require("electron")');

writeFileSync(file, content);

cpSync(iconsSource, iconsDestination, {
    recursive: true
});

console.log(`🖼️ Iconos copiados: ${iconsDestination}`);
