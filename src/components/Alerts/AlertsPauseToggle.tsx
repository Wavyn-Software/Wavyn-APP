// src/components/Alerts/AlertsPauseToggle.tsx

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";

import { t } from "@wavyn/core/i18n";
import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";

import { MessageType } from "@/shared/socket/MessageType";

/**
 * Pausa o reanuda la reproducción de las alertas, en la cabecera de un panel (el de alertas y el feed de actividad).
 * El estado llega del servidor: cambiarlo en un sitio lo cambia en todos.
 */
export default function AlertsPauseToggle() {
    const socket = useSocket();

    const [paused, setPaused] = useState(true);

    useEvent(MessageType.AlertSchedulerStatus, (event: { data?: { paused?: boolean }; paused?: boolean }) => {
        const status = event.data ?? event;

        if (typeof status?.paused === "boolean") {
            setPaused(status.paused);
        }
    });

    useEffect(() => {
        if (socket.connected) {
            socket.send({ type: MessageType.AlertSchedulerGetStatus, data: {} });
        }
    }, [socket.connected, socket.send]);

    return (
        <HeaderToggle
            active={!paused}
            activeLabel={t("app.alertsPauseToggle.alertsOn")}
            inactiveLabel={t("app.alertsPauseToggle.alertsPaused")}
            activeIcon={Play}
            inactiveIcon={Pause}
            title={paused ? t("app.alertsPauseToggle.resumeAlerts") : t("app.alertsPauseToggle.pauseAlerts")}
            onToggle={() =>
                socket.send({
                    type: paused ? MessageType.AlertSchedulerResume : MessageType.AlertSchedulerPause,
                    data: {}
                })
            }
        />
    );
}
