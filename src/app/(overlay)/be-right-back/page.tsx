// src/app/(overlay)/be-right-back/page.tsx

"use client";

import { useEffect, useRef } from "react";

import useBeRightBackSettings from "@/hooks/useBeRightBackSettings";
import { MessageType } from "@/shared/socket/MessageType";
import useEvent from "@/core/events/useEvent";
import { BeRightBackOverlaySettings } from "@/shared/models/BeRightBackOverlaySettings";
import BeRightBackDefault from "@/components/Default/BeRightBackDefault";

export default function BeRightBackOverlay() {
    const { settings, loading, updateFromServer } = useBeRightBackSettings();

    const containerRef = useRef<HTMLDivElement | null>(null);

    useEvent<BeRightBackOverlaySettings>(MessageType.BeRightBackSettingsUpdated, updatedSettings => {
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

        style.dataset.beRightBackStyles = "";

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
            console.error("[BeRightBack] Error ejecutando JavaScript:", error);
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
            <main className="be-right-back-overlay">
                <BeRightBackDefault />
            </main>
        );
    }

    return (
        <main
            className="be-right-back-overlay"
            ref={containerRef}
        />
    );
}
