"use client";

import { useMemo, useState } from "react";

import { AlertView } from "@/shared/models/AlertView";
import Alert from "./Alert";
import { resolveAlertAssetUrl } from "./resolveAlertAssetUrl";

interface Props {
    title: string;
    message: string;
    sound: string | null;
    image: string | null;
}

export default function AlertPreviewPanel({ title, message, sound, image }: Readonly<Props>) {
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
            payload: {}
        }),
        [image, message, previewKey, sound, title]
    );

    function refresh() {
        setPreviewKey(value => value + 1);
    }

    return (
        <div style={{ marginTop: 24 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                <strong>Vista previa</strong>
                <button
                    type="button"
                    onClick={refresh}
                >
                    Reproducir preview
                </button>
            </div>

            <div style={{ border: "1px solid #ccc", padding: 16, minHeight: 160 }}>
                <Alert
                    key={preview.id}
                    alert={preview}
                />
            </div>

            {sound && <p style={{ fontSize: 12 }}>Sonido: {resolveAlertAssetUrl(sound, "audio")}</p>}
        </div>
    );
}
