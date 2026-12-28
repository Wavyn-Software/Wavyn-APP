// src/hooks/useFont.ts
import { useEffect } from "react";
import ServicesConfig from "@/config/services";

interface Options {
    id: string | null | undefined;

    family: string | null | undefined;

    weight?: number;

    style?: "normal" | "italic";
}

/** Estilo de texto con tipografía de Fontsource (overlays). */
export interface FontStyleLike {
    fontId?: string | null;
    fontFamily?: string | null;
    fontWeight?: number;
    visible?: boolean;
}

/**
 * Registra la tipografía de Fontsource con `@font-face` (una sola vez por
 * tipografía, peso y estilo). Las fuentes del sistema no tienen `id` y no se cargan.
 */
function loadFont({ id, family, weight = 400, style = "normal" }: Options) {
    if (!id || !family) {
        return;
    }

    const styleId = `fontsource-${id}-${weight}-${style}`;

    if (document.getElementById(styleId)) {
        return;
    }

    const styleElement = document.createElement("style");

    styleElement.id = styleId;

    styleElement.textContent = `
        @font-face {
            font-family: "${family}";
            font-style: ${style};
            font-display: swap;
            font-weight: ${weight};

            src: url("${ServicesConfig.fontsource.cdn}/${id}@latest/latin-${weight}-${style}.woff2")
                format("woff2");
        }
    `;

    document.head.appendChild(styleElement);
}

export default function useFont({ id, family, weight = 400, style = "normal" }: Options) {
    useEffect(() => {
        loadFont({ id, family, weight, style });
    }, [id, family, weight, style]);
}

/**
 * Carga las tipografías de varios estilos de texto (los ocultos se omiten).
 */
export function useFontStyles(styles: readonly (FontStyleLike | null | undefined)[]) {
    const key = styles
        .map(style => (style && style.visible !== false ? `${style.fontId}|${style.fontFamily}|${style.fontWeight}` : ""))
        .join(",");

    useEffect(() => {
        for (const style of styles) {
            if (style && style.visible !== false) {
                loadFont({ id: style.fontId, family: style.fontFamily, weight: style.fontWeight });
            }
        }
        // `key` resume los estilos: solo se vuelve a ejecutar si cambia alguna tipografía.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
}
