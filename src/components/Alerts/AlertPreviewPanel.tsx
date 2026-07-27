// src/components/Alerts/AlertPreviewPanel.tsx

"use client";

import { useMemo, useState } from "react";

import type { AlertVisualSettings } from "@/shared/alerts/alertVisualSettings";
import type { AlertView } from "@/shared/models/AlertView";

import Alert from "./Alert";

interface Props {
    alertType: string;

    title: string;

    message: string;

    sound: string | null;

    image: string | null;

    visual: AlertVisualSettings;
}

export default function AlertPreviewPanel({ alertType, title, message, sound, image, visual }: Readonly<Props>) {
    const [previewKey] = useState(0);

    const preview: AlertView = useMemo(
        () => ({
            id: `preview-${alertType}-${previewKey}`,

            type: alertType,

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
        [alertType, image, message, previewKey, sound, title, visual]
    );

    return (
        <div className="alert-preview-panel">
            <div className="alert-preview-panel-header">
                <div>
                    <span className="alert-preview-panel-eyebrow">Preview</span>

                    <h3>Vista previa</h3>
                </div>
            </div>

            <div className="alert-preview-panel-viewport">
                <Alert
                    key={preview.id}
                    alert={preview}
                    playAudio={false}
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
