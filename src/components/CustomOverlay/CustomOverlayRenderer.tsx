import { useEffect, useRef } from "react";

import { prepareScript } from "@/lib/customScript";
import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";

interface Props {
    /** El overlay (en los logs y en el `data-*` de la hoja de estilos). */
    type: string;
    settings: CustomOverlaySettings;
    data: Record<string, unknown>;
    /**
     * Datos que cambian solos (cuenta atrás, votos...): el HTML y el JavaScript se montan una vez y cada cambio
     * actualiza las variables y los elementos con `data-field="ruta"` y lanza el evento `wavyn:data` en `container`. Sin él, cada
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

/** `{{ruta}}`, con el texto escapado, y `{{{ruta}}}`, sin escapar (los campos `...Html`, ya preparados). */
const VARIABLE = /{{{\s*([\w.-]+)\s*}}}|{{\s*([\w.-]+)\s*}}/g;

/**
 * De una pasada: lo que escribe un usuario no se vuelve a mirar, aunque lleve llaves. `{{message}}` pone `messageHtml`
 * si lo hay (en los chats, el mensaje con sus emotes), y así `{{badges}}` y `{{logo}}`.
 */
function renderTemplate(html: string, data: Record<string, unknown>) {
    return html.replace(VARIABLE, (_match, raw?: string, escaped?: string) => {
        if (raw) return text(read(data, raw));

        const path = escaped ?? "";

        return `${path}Html` in data ? text(data[`${path}Html`]) : escapeHtml(text(read(data, path)));
    });
}

type Update = (data: Record<string, unknown>) => void;

/** Monta el HTML de un overlay en directo: devuelve cómo actualizar los textos y los atributos con variables. */
function mountLive(container: HTMLElement, html: string): Update {
    const template = document.createElement("template");
    template.innerHTML = html;

    const updates: Update[] = [];

    function bind(source: string, write: (value: string) => void) {
        if (source.search(VARIABLE) === -1) return;

        let previous: string | null = null;

        updates.push(data => {
            const value = source.replace(VARIABLE, (_match, raw?: string, escaped?: string) =>
                text(read(data, raw ?? escaped ?? ""))
            );

            if (value !== previous) write(value);
            previous = value;
        });
    }

    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);

    while (walker.nextNode()) {
        const node = walker.currentNode;

        if (node instanceof Element) {
            for (const attribute of node.attributes) bind(attribute.value, value => (attribute.value = value));
        } else {
            bind(node.nodeValue ?? "", value => (node.nodeValue = value));
        }
    }

    return data => {
        for (const update of updates) update(data);

        // La primera vez, ya con los datos: una imagen no llega a pedir `{{image}}`
        if (template.content.hasChildNodes()) container.replaceChildren(template.content);
    };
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
    const updateLive = useRef<Update | null>(null);
    /** El `data` del JavaScript: en directo es siempre el mismo objeto, con los últimos datos. */
    const scriptData = useRef<Record<string, unknown>>({});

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

        if (live) {
            updateLive.current = mountLive(container, settings.html);
            updateLive.current(currentData);
        } else {
            container.innerHTML = renderTemplate(settings.html, currentData);
        }

        fillFields(container, currentData);

        let style: HTMLStyleElement | null = null;

        if (withStyle) {
            style = document.createElement("style");
            style.dataset.customOverlay = type;
            style.textContent = settings.css;
            document.head.appendChild(style);
        }

        scriptData.current = { ...currentData };

        let cleanup: (() => void) | undefined;

        try {
            const execute = new Function("container", "data", `"use strict";\n${prepareScript(settings.js)}`);
            const result: unknown = execute(container, scriptData.current);
            if (typeof result === "function") cleanup = result as () => void;
        } catch (error) {
            console.error(`[CustomOverlay:${type}] Error ejecutando JavaScript:`, error);
        }

        return () => {
            cleanup?.();
            style?.remove();
            updateLive.current = null;
            container.innerHTML = "";
        };
    }, [live, mountKey, settings.css, settings.html, settings.js, type, withStyle]);

    useEffect(() => {
        const container = containerRef.current;
        if (!live || !container) return;

        const currentData = JSON.parse(serializedData) as Record<string, unknown>;

        updateLive.current?.(currentData);
        fillFields(container, currentData);

        for (const key of Object.keys(scriptData.current)) {
            if (!(key in currentData)) delete scriptData.current[key];
        }

        Object.assign(scriptData.current, currentData);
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
