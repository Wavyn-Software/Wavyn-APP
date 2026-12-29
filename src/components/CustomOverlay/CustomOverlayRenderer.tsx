import { useEffect, useRef } from "react";

import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";

interface Props {
    /** El overlay (en los logs y en el `data-*` de la hoja de estilos). */
    type: string;
    settings: CustomOverlaySettings;
    data: Record<string, unknown>;
    /**
     * Datos que cambian solos (cuenta atrás, votos...): el HTML y el JavaScript se montan una vez y cada cambio
     * actualiza los elementos con `data-field="ruta"` y lanza el evento `wavyn:data` en `container`. Sin él, cada
     * cambio de los datos vuelve a montar el código.
     */
    live?: boolean;
    /** Añade el CSS; sin él, lo pone `CustomOverlayStyle` una vez (en los chats, uno por mensaje). */
    withStyle?: boolean;
}

function escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, character => {
        const entities: Record<string, string> = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}

function read(data: Record<string, unknown>, key: string) {
    return key.split(".").reduce<unknown>((current, part) => {
        if (!current || typeof current !== "object") return undefined;
        return (current as Record<string, unknown>)[part];
    }, data);
}

function text(value: unknown) {
    if (value === undefined || value === null) return "";
    return typeof value === "string" ? value : String(value);
}

/** `{{ruta}}` con el texto escapado y `{{{ruta}}}` sin escapar (los campos `...Html` que ya vienen preparados). */
function renderTemplate(html: string, data: Record<string, unknown>) {
    return html
        .replace(/{{{\s*([\w.-]+)\s*}}}/g, (_match, key: string) => text(read(data, key)))
        .replace(/{{\s*([\w.-]+)\s*}}/g, (_match, key: string) => escapeHtml(text(read(data, key))));
}

/** El texto de los elementos con `data-field`. */
function fillFields(container: HTMLElement, data: Record<string, unknown>) {
    for (const element of container.querySelectorAll<HTMLElement>("[data-field]")) {
        element.textContent = text(read(data, element.dataset.field ?? ""));
    }
}

/** El CSS del código personalizado, una vez para todos los elementos que lo usan. */
export function CustomOverlayStyle({ type, css }: Readonly<{ type: string; css: string }>) {
    useEffect(() => {
        const style = document.createElement("style");
        style.dataset.customOverlay = type;
        style.textContent = css;
        document.head.appendChild(style);

        return () => style.remove();
    }, [type, css]);

    return null;
}

export default function CustomOverlayRenderer({ type, settings, data, live = false, withStyle = true }: Readonly<Props>) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const serializedData = JSON.stringify(data) ?? "{}";
    const latestData = useRef(serializedData);

    // Antes que el efecto que monta el código, que lee este valor.
    useEffect(() => {
        latestData.current = serializedData;
    }, [serializedData]);

    // En el modo en directo, los datos no vuelven a montar el código: se leen del último valor al montarlo
    const mountKey = live ? "" : serializedData;

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const currentData = JSON.parse(latestData.current) as Record<string, unknown>;

        container.innerHTML = renderTemplate(settings.html, currentData);
        fillFields(container, currentData);

        let style: HTMLStyleElement | null = null;

        if (withStyle) {
            style = document.createElement("style");
            style.dataset.customOverlay = type;
            style.textContent = settings.css;
            document.head.appendChild(style);
        }

        let cleanup: (() => void) | undefined;

        try {
            const execute = new Function("container", "data", `"use strict";\n${settings.js}`);
            const result: unknown = execute(container, currentData);
            if (typeof result === "function") cleanup = result as () => void;
        } catch (error) {
            console.error(`[CustomOverlay:${type}] Error ejecutando JavaScript:`, error);
        }

        return () => {
            cleanup?.();
            style?.remove();
            container.innerHTML = "";
        };
    }, [mountKey, settings.css, settings.html, settings.js, type, withStyle]);

    useEffect(() => {
        const container = containerRef.current;
        if (!live || !container) return;

        const currentData = JSON.parse(serializedData) as Record<string, unknown>;

        fillFields(container, currentData);
        container.dispatchEvent(new CustomEvent("wavyn:data", { detail: currentData }));
    }, [live, serializedData]);

    return (
        <div
            ref={containerRef}
            className={`custom-overlay custom-overlay--${type}`}
            data-custom-overlay={type}
        />
    );
}
