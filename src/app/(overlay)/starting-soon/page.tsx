// src/app/(overlay)/starting-soon/page.tsx

"use client";

import { useEffect, useRef } from "react";

import useStartingSoonSettings from "@/hooks/useStartingSoonSettings";
import { MessageType } from "@/shared/socket/MessageType";
import useEvent from "@/core/events/useEvent";
import { StartingSoonOverlaySettings } from "@/shared/models/StartingSoonOverlaySettings";
import StartingSoonDefault from "@/components/Default/StatingSoonDefault";

export default function StartingSoonOverlay() {
    const { settings, loading, updateFromServer } = useStartingSoonSettings();

    const containerRef = useRef<HTMLDivElement | null>(null);

    useEvent<StartingSoonOverlaySettings>(MessageType.StartingSoonSettingsUpdated, updatedSettings => {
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

        style.dataset.startingSoonStyles = "";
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
            console.error("[StartingSoon] Error ejecutando JavaScript:", error);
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
            <main className="starting-soon-overlay">
                <StartingSoonDefault />
            </main>
        );
    }

    return (
        <main
            className="starting-soon-overlay"
            ref={containerRef}
        />
    );
}
