"use client";

import { useEffect, useRef } from "react";

import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";

interface Props {
    type: "alerts" | "social-media";
    settings: CustomOverlaySettings;
    data: Record<string, unknown>;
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

function renderTemplate(html: string, data: Record<string, unknown>) {
    return html.replace(/{{\s*([\w.-]+)\s*}}/g, (_match, key: string) => {
        const value = key.split(".").reduce<unknown>((current, part) => {
            if (!current || typeof current !== "object") return undefined;
            return (current as Record<string, unknown>)[part];
        }, data);

        if (value === undefined || value === null) return "";
        return escapeHtml(typeof value === "string" ? value : String(value));
    });
}

export default function CustomOverlayRenderer({ type, settings, data }: Readonly<Props>) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const serializedData = JSON.stringify(data) ?? "{}";

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const currentData = JSON.parse(serializedData) as Record<string, unknown>;

        container.innerHTML = renderTemplate(settings.html, currentData);

        const style = document.createElement("style");
        style.dataset.customOverlay = type;
        style.textContent = settings.css;
        document.head.appendChild(style);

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
            style.remove();
            container.innerHTML = "";
        };
    }, [serializedData, settings.css, settings.html, settings.js, type]);

    return (
        <div
            ref={containerRef}
            className={`custom-overlay custom-overlay--${type}`}
            data-custom-overlay={type}
        />
    );
}
