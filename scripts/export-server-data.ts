// scripts/export-server-data.ts

/**
 * Exporta a desktop/src/server/generated/ los datos de shared/ que el servidor de la aplicación (Rust) incluye al
 * compilar: los ajustes por defecto de los overlays (shared/overlays/OverlayRegistry.ts) y las voces del TTS
 * (shared/models/TtsVoice.ts).
 *
 * Se vuelve a generar al cambiar alguno de ellos: pnpm server-data
 */

import fs from "node:fs";
import path from "node:path";

import { TIKTOK_VOICES } from "@/shared/models/TtsVoice";
import { OVERLAYS } from "@/shared/overlays/OverlayRegistry";

const directory = path.resolve(import.meta.dirname, "../desktop/src/server/generated");

const overlays = Object.fromEntries(
    Object.entries(OVERLAYS).map(([id, overlay]) => [id, { settingsKey: overlay.settingsKey, defaults: overlay.defaults }])
);

fs.mkdirSync(directory, { recursive: true });
fs.writeFileSync(path.join(directory, "overlays.json"), `${JSON.stringify(overlays, null, 4)}\n`);
fs.writeFileSync(path.join(directory, "tts-voices.json"), `${JSON.stringify(TIKTOK_VOICES, null, 4)}\n`);

console.log(`Datos exportados a ${path.relative(process.cwd(), directory)}`);
