// src/components/Alerts/VisualEditor/AlertPreviewPanel.tsx

import { t } from "@wavyn/core/i18n";
import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import Alert from "@/components/Alerts/Alert";

import type { AlertView } from "@/shared/models/AlertView";
import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";
import { DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";
import { Platform } from "@wavyn/core/shared/Platform";

interface Props {
    alertType: StreamElementsEventType;

    title: string;

    subtitle: string;

    sound?: string | null;

    image?: string | null;

    visual: AlertVisualSettings;

    custom?: CustomOverlaySettings;

    platform?: Platform;
}

export default function AlertPreviewPanel({
    alertType,
    title,
    subtitle,
    sound = null,
    image = null,
    visual,
    custom = DEFAULT_CUSTOM_OVERLAY_SETTINGS,
    platform
}: Readonly<Props>) {
    const alert: AlertView = {
        id: `preview-${alertType}`,

        type: alertType,

        platform: platform ?? Platform.Twitch,

        title,

        subtitle,

        sound,

        image,

        visual,

        custom,

        duration: 5000,

        priority: 0,

        enabled: true,

        payload: {
            message: ["subscribe", "subscribe-prime", "tip", "cheer"].includes(alertType)
                ? t("app.alertTestActions.thisIsAMessageSentBy")
                : undefined
        }
    };

    return (
        <div className="alert-preview-panel">
            <div className="alert-preview-panel__header">
                <span>{t("app.alertPreviewPanel.preview")}</span>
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
