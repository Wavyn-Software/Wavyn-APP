// src/components/Alerts/AlertPreviewPanel.tsx

"use client";

import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import Alert from "./Alert";

import type { AlertView } from "@/shared/models/AlertView";
import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";

interface Props {
    alertType: StreamElementsEventType;

    title: string;

    subtitle: string;

    sound?: string | null;

    image?: string | null;

    visual: AlertVisualSettings;
}

export default function AlertPreviewPanel({ alertType, title, subtitle, sound = null, image = null, visual }: Readonly<Props>) {
    const alert: AlertView = {
        id: `preview-${alertType}`,

        type: alertType,

        title,

        subtitle,

        sound,

        image,

        visual,

        duration: 5000,

        priority: 0,

        enabled: true,

        payload: {
            message: ["subscribe", "subscribe-prime", "tip", "cheer"].includes(alertType)
                ? "Este es un mensaje enviado por el usuario, y como se vería en la notificación."
                : undefined
        }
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
