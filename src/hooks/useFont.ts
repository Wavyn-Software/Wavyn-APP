// src/hooks/useFont.ts
"use client";

import { useEffect } from "react";

interface Options {
    id: string | null | undefined;

    family: string | null | undefined;

    weight?: number;

    style?: "normal" | "italic";
}

export default function useFont({ id, family, weight = 400, style = "normal" }: Options) {
    useEffect(() => {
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

                src: url("https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest/latin-${weight}-${style}.woff2")
                    format("woff2");
            }
        `;

        document.head.appendChild(styleElement);
    }, [id, family, weight, style]);
}
