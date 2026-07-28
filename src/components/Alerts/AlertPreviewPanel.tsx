// src/components/Alerts/AlertPreviewPanel.tsx

"use client";

import Alert from "./Alert";

import type { AlertView } from "@/shared/models/AlertView";
import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";

interface Props {
    alertType: string;

    title: string;

    message: string;

    sound?: string | null;

    image?: string | null;

    visual: AlertVisualSettings;
}

export default function AlertPreviewPanel({ alertType, title, message, sound = null, image = null, visual }: Readonly<Props>) {
    const alert: AlertView = {
        id: `preview-${alertType}`,

        type: alertType,

        title,

        message,

        sound,

        image,

        visual,

        duration: 5000,

        priority: 0,

        enabled: true,

        payload: {}
    };

    return (
        <div className="alert-preview-panel">
            <div className="alert-preview-panel__header">
                <span>Vista previa</span>
            </div>

            <div className="alert-preview-panel__content">
                <Alert
                    alert={alert}
                    playAudio={false}
                />
            </div>
        </div>
    );
}
