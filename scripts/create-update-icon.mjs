import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { decodeIco, encodeIco } from "icojs";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const root = path.resolve(__dirname, "..");

const inputPath = path.join(root, "icons", "Wavyn-APP.ico");
const outputPath = path.join(root, "icons", "Wavyn-APP-update.ico");
const tempDir = path.join(root, ".tmp-update-icon");

if (!fs.existsSync(inputPath)) {
    throw new Error(`No se encontró el icono original: ${inputPath}`);
}

console.log("🎨 Creando icono de actualización...");
console.log(`📥 Entrada:  ${inputPath}`);
console.log(`📤 Salida:   ${outputPath}`);

fs.mkdirSync(tempDir, { recursive: true });

try {
    const icoBuffer = fs.readFileSync(inputPath);

    const images = await decodeIco(icoBuffer, "image/png");

    if (!images.length) {
        throw new Error("El ICO no contiene imágenes.");
    }

    const generatedImages = [];

    for (const image of images) {
        const width = image.width;
        const height = image.height;

        console.log(`🖼️ Procesando ${width}x${height} (${image.bpp} bits)...`);

        const sourcePng = Buffer.from(image.buffer);

        /*
         * =========================================================
         * TAMAÑO DEL PUNTO AZUL
         * =========================================================
         */

        const dotSize = Math.max(4, Math.round(Math.min(width, height) * 0.5));

        const dotRadius = dotSize / 2;

        /*
         * =========================================================
         * SEPARACIÓN TRANSPARENTE
         * =========================================================
         *
         * El punto azul mantiene su tamaño.
         *
         * El círculo recortado de la imagen original será
         * ligeramente mayor.
         */

        const transparentBorder = Math.max(1, Math.round(dotSize * 0.15));

        const cutoutSize = dotSize + transparentBorder * 2;
        const cutoutRadius = cutoutSize / 2;

        /*
         * =========================================================
         * CENTRO COMÚN
         * =========================================================
         *
         * El punto azul queda pegado a los bordes inferior
         * y derecho.
         *
         * Tanto el punto como el recorte utilizan exactamente
         * el mismo centro.
         */

        const dotX = width - dotSize;
        const dotY = height - dotSize;

        const centerX = dotX + dotRadius;
        const centerY = dotY + dotRadius;

        /*
         * =========================================================
         * MÁSCARA CON CÍRCULO TRANSPARENTE
         * =========================================================
         *
         * Blanco = conservar la imagen.
         * Negro = hacer transparente.
         *
         * El círculo recortado y el punto azul comparten
         * exactamente el mismo centro.
         */

        const maskSvg = `
            <svg
                width="${width}"
                height="${height}"
                viewBox="0 0 ${width} ${height}"
                xmlns="http://www.w3.org/2000/svg"
            >
                <defs>
                    <mask
                        id="cutout"
                        maskUnits="userSpaceOnUse"
                        x="0"
                        y="0"
                        width="${width}"
                        height="${height}"
                    >
                        <rect
                            x="0"
                            y="0"
                            width="${width}"
                            height="${height}"
                            fill="white"
                        />

                        <circle
                            cx="${centerX}"
                            cy="${centerY}"
                            r="${cutoutRadius}"
                            fill="black"
                        />
                    </mask>
                </defs>

                <rect
                    x="0"
                    y="0"
                    width="${width}"
                    height="${height}"
                    fill="white"
                    mask="url(#cutout)"
                />
            </svg>
        `;

        /*
         * Aplicamos la máscara al icono original.
         */
        const originalWithCutout = await sharp(sourcePng)
            .ensureAlpha()
            .composite([
                {
                    input: Buffer.from(maskSvg),
                    blend: "dest-in"
                }
            ])
            .png()
            .toBuffer();

        /*
         * =========================================================
         * PUNTO AZUL
         * =========================================================
         *
         * Sin borde.
         * Sin margen.
         * Mismo centro que el recorte transparente.
         */

        const overlaySvg = `
            <svg
                width="${width}"
                height="${height}"
                viewBox="0 0 ${width} ${height}"
                xmlns="http://www.w3.org/2000/svg"
            >
                <circle
                    cx="${centerX}"
                    cy="${centerY}"
                    r="${dotRadius}"
                    fill="#0078D4"
                />
            </svg>
        `;

        /*
         * =========================================================
         * SUPERPONER EL PUNTO AZUL
         * =========================================================
         */

        const result = await sharp(originalWithCutout)
            .composite([
                {
                    input: Buffer.from(overlaySvg),
                    blend: "over"
                }
            ])
            .png()
            .toBuffer();

        /*
         * =========================================================
         * GUARDAR PNG TEMPORAL
         * =========================================================
         */

        const outputPngPath = path.join(tempDir, `Wavyn-APP-update-${width}x${height}.png`);

        fs.writeFileSync(outputPngPath, result);

        generatedImages.push({
            buffer: result
        });
    }

    /*
     * =========================================================
     * GENERAR ICO
     * =========================================================
     */

    console.log("📦 Generando ICO...");

    const ico = await encodeIco(generatedImages);

    fs.writeFileSync(outputPath, Buffer.from(ico));

    console.log("");
    console.log("✅ Icono creado correctamente:");
    console.log(outputPath);
} finally {
    fs.rmSync(tempDir, {
        recursive: true,
        force: true
    });
}
