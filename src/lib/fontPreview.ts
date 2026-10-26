// src/lib/fontPreview.ts

import ServicesConfig from "@/config/services";

import type { Font } from "@/shared/fonts/Font";

/*
 * Vista previa de las tipografías del selector.
 *
 * Cada tipografía se carga una sola vez por sesión y solo cuando se muestra:
 * un único archivo (su subconjunto por defecto, peso 400 o el más cercano).
 * El navegador guarda los archivos en caché, así que en los siguientes
 * arranques aparecen al instante sin volver a descargarlos.
 */

const loaded = new Map<string, string>();

const pending = new Map<string, Promise<string | null>>();

/** Tipografías cuya vista previa no se ha podido cargar: no se reintentan. */
const failed = new Set<string>();

/** Nombre con el que se registra la vista previa (no interfiere con `useFont`). */
function previewFamily(font: Font) {
    return `wavyn-preview-${font.id}`;
}

function closestWeight(weights: number[]) {
    if (weights.length === 0 || weights.includes(400)) {
        return 400;
    }

    return [...weights].sort((a, b) => Math.abs(a - 400) - Math.abs(b - 400))[0];
}

/** Familia CSS de la vista previa si ya está cargada. */
export function getFontPreview(fontId: string): string | undefined {
    return loaded.get(fontId);
}

/**
 * Carga la vista previa de una tipografía. Devuelve la familia CSS que hay que
 * usar, o `null` si no se ha podido cargar (se mostrará con la fuente por defecto).
 */
export function loadFontPreview(font: Font): Promise<string | null> {
    const cached = loaded.get(font.id);

    if (cached) {
        return Promise.resolve(cached);
    }

    if (failed.has(font.id)) {
        return Promise.resolve(null);
    }

    const existing = pending.get(font.id);

    if (existing) {
        return existing;
    }

    const family = previewFamily(font);
    const weight = closestWeight(font.weights);
    const style = font.styles.includes("normal") || font.styles.length === 0 ? "normal" : font.styles[0];
    const subset = font.defSubset || "latin";

    const url = `${ServicesConfig.fontsource.cdn}/${font.id}@latest/${subset}-${weight}-${style}.woff2`;

    const promise = new FontFace(family, `url("${url}") format("woff2")`, { weight: String(weight), style })
        .load()
        .then(face => {
            document.fonts.add(face);
            loaded.set(font.id, family);

            return family;
        })
        .catch(() => {
            failed.add(font.id);

            return null;
        })
        .finally(() => {
            pending.delete(font.id);
        });

    pending.set(font.id, promise);

    return promise;
}
