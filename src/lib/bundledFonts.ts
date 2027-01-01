// src/lib/bundledFonts.ts

import ServicesConfig from "@/config/services";

import type { Font } from "@/shared/fonts/Font";

const bundled = (id: string, family: string, weights: number[], spacing = 0) => ({
    id,
    family,
    weights,
    spacing,
    subsets: ["latin"],
    styles: ["normal"],
    defSubset: "latin",
    variable: false,
    lastModified: "",
    category: "display",
    version: "",
    type: "other"
});

/**
 * Las que vienen con la app (public/fonts, cada una con su licencia): se ven sin internet. Solo pueden estar las que dejan
 * redistribuirse. Las dos son para temporizadores: el 1 ocupa lo mismo que los demás números, y el tiempo no baila al cambiar.
 */
export const BUNDLED_FONTS: readonly (Font & { spacing: number })[] = [
    // La de los relojes digitales. Sus cifras vienen muy separadas
    bundled("dseg7-classic", "DSEG7 Classic", [300, 400, 700], -9),
    // De puntos, como la pantalla de un teléfono antiguo
    bundled("doto", "Doto", [100, 200, 300, 400, 500, 600, 700, 800, 900])
];

export const getBundledFont = (fontId: string) => BUNDLED_FONTS.find(font => font.id === fontId);

/** Si solo tiene bien dibujados los números: en los de siete segmentos, las letras apenas se leen. */
export const isDigitsOnly = (fontId: string) => fontId.startsWith("dseg7");

/** La separación entre caracteres (% del tamaño) con la que mejor se ve cada una. */
export const getFontSpacing = (fontId: string) => getBundledFont(fontId)?.spacing ?? 0;

/** El archivo de una tipografía: el de la app, o el de Fontsource. */
export function getFontUrl(fontId: string, weight: number, style: string, subset = "latin") {
    const folder = getBundledFont(fontId) ? `/fonts/${fontId}` : `${ServicesConfig.fontsource.cdn}/${fontId}@latest`;

    return `${folder}/${subset}-${weight}-${style}.woff2`;
}
