// src/components/CustomOverlay/CustomCodeOverlay.tsx

"use client";

import { type ReactNode, useEffect, useRef } from "react";

import useEvent from "@/core/events/useEvent";

import type { CustomCodeOverlaySettings } from "@/shared/models/CustomCodeOverlaySettings";
import type { MessageType } from "@/shared/socket/MessageType";

interface Props {
    /** Resultado del hook de ajustes del overlay. */
    source: {
        settings: CustomCodeOverlaySettings;
        loading: boolean;
        updateFromServer: (settings: CustomCodeOverlaySettings) => void;
    };
    settingsUpdatedType: MessageType;
    className: string;
    /** Nombre usado en los logs y en el `data-*` de la hoja de estilos. */
    name: string;
    /** Diseño predeterminado cuando el código personalizado está desactivado. */
    fallback: ReactNode;
}

/**
 * Overlay que ejecuta el HTML, CSS y JavaScript personalizados
 * guardados en sus ajustes.
 */
export default function CustomCodeOverlay({ source, settingsUpdatedType, className, name, fallback }: Readonly<Props>) {
    const { settings, loading, updateFromServer } = source;

    const containerRef = useRef<HTMLDivElement | null>(null);

    useEvent<CustomCodeOverlaySettings>(settingsUpdatedType, updateFromServer);

    useEffect(() => {
        const container = containerRef.current;

        if (loading || !settings.customOverlay || !container) {
            return;
        }

        container.innerHTML = settings.html;

        const style = document.createElement("style");

        style.dataset.customOverlay = name;
        style.textContent = settings.css;

        document.head.appendChild(style);

        let cleanup: (() => void) | undefined;

        try {
            const execute = new Function("container", `"use strict";\n${settings.js}`);

            const result = execute(container);

            if (typeof result === "function") {
                cleanup = result;
            }
        } catch (error) {
            console.error(`[${name}] Error ejecutando JavaScript:`, error);
        }

        return () => {
            cleanup?.();

            style.remove();

            container.innerHTML = "";
        };
    }, [loading, name, settings.customOverlay, settings.html, settings.css, settings.js]);

    if (loading) {
        return null;
    }

    if (!settings.customOverlay) {
        return <main className={className}>{fallback}</main>;
    }

    return (
        <main
            className={className}
            ref={containerRef}
        />
    );
}
