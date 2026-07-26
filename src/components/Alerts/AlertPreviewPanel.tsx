// src/components/Alerts/AlertPreviewPanel.tsx
"use client";

import { useMemo, useState } from "react";

import { AlertView } from "@/shared/models/AlertView";
import { AlertVisualSettings } from "@/shared/alerts/alertVisualSettings";

import Alert from "./Alert";

interface Props {
    title: string;

    message: string;

    sound: string | null;

    image: string | null;

    visual: AlertVisualSettings;
}

export default function AlertPreviewPanel({ title, message, sound, image, visual }: Readonly<Props>) {
    const [previewKey, setPreviewKey] = useState(0);

    const preview: AlertView = useMemo(
        () => ({
            id: `preview-${previewKey}`,

            type: "preview",

            title,

            message,

            duration: 5000,

            priority: 0,

            enabled: true,

            sound,

            image,

            visual,

            payload: {}
        }),
        [image, message, previewKey, sound, title, visual]
    );

    function refresh() {
        setPreviewKey(value => value + 1);
    }

    return (
        <div className="alert-preview-panel">
            <div className="alert-preview-panel-header">
                <div>
                    <span className="alert-preview-panel-eyebrow">Preview</span>

                    <h3>Vista previa</h3>
                </div>

                <button
                    type="button"
                    onClick={refresh}
                >
                    ▶ Reproducir
                </button>
            </div>

            <div className="alert-preview-panel-viewport">
                <Alert
                    key={preview.id}
                    alert={preview}
                />
            </div>

            {sound && (
                <div className="alert-preview-panel-sound">
                    <span>Sonido activo</span>

                    <code>{sound}</code>
                </div>
            )}
        </div>
    );
}
