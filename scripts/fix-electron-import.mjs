// scripts/fix-electron-import.mjs - Fix Electron package import after tsc-alias

import { readFileSync, writeFileSync } from "node:fs";

const file = "dist/electron/electron/main.js";

let content = readFileSync(file, "utf8");

content = content.replace('require("../electron")', 'require("electron")');

writeFileSync(file, content);
