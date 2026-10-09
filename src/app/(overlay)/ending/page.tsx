// src/app/(overlay)/ending/page.tsx

"use client";

import { useEffect, useRef } from "react";

import useEndingSettings from "@/hooks/useEndingSettings";
import { MessageType } from "@/shared/socket/MessageType";
import useEvent from "@/core/events/useEvent";
import { EndingOverlaySettings } from "@/shared/models/EndingOverlaySettings";
import EndingDefault from "@/components/Default/EndingDefault";

export default function EndingOverlay() {
    const { settings, loading, updateFromServer } = useEndingSettings();

    const containerRef = useRef<HTMLDivElement | null>(null);

    useEvent<EndingOverlaySettings>(MessageType.EndingSettingsUpdated, updatedSettings => {
        updateFromServer(updatedSettings);
    });

    useEffect(() => {
        if (loading || !containerRef.current) {
            return;
        }

        const container = containerRef.current;

        // --------------------------------------------------
        // HTML
        // --------------------------------------------------

        container.innerHTML = settings.html;

        // --------------------------------------------------
        // CSS
        // --------------------------------------------------

        const style = document.createElement("style");

        style.dataset.endingStyles = "";

        style.textContent = settings.css;

        document.head.appendChild(style);

        // --------------------------------------------------
        // JavaScript
        // --------------------------------------------------

        let cleanup: (() => void) | undefined;

        try {
            const execute = new Function("container", `"use strict";\n${settings.js}`);

            const result = execute(container);

            if (typeof result === "function") {
                cleanup = result;
            }
        } catch (error) {
            console.error("[Ending] Error ejecutando JavaScript:", error);
        }

        // --------------------------------------------------
        // Cleanup
        // --------------------------------------------------

        return () => {
            cleanup?.();

            style.remove();

            container.innerHTML = "";
        };
    }, [loading, settings.html, settings.css, settings.js]);

    if (loading) {
        return null;
    }

    if (!settings.customOverlay) {
        return (
            <main className="ending-overlay">
                <EndingDefault />
            </main>
        );
    }

    return (
        <main
            className="ending-overlay"
            ref={containerRef}
        />
    );
}
