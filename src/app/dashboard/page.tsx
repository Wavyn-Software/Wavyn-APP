// src/app/dashboard/page.tsx
"use client";

import useSocket from "@/core/socket/useSocket";
import useSettings from "@/hooks/useSettings";
import { MessageType } from "@/shared/socket/MessageType";
import useAlerts from "@/hooks/useAlerts";
import PlayingAlert from "@/components/Alerts/PlayingAlert";
import PendingAlerts from "@/components/Alerts/PendingAlerts";
import AlertHistory from "@/components/Alerts/AlertHistory";
import DashboardActions from "@/components/Dashboard/DashboardActions";
import AlertSettingsPanel from "@/components/Settings/AlertSettingsPanel";

export default function Dashboard() {
    const socket = useSocket();

    const { alerts, reload } = useAlerts();

    const { settings, setSettings, save } = useSettings();

    function follow(user: string) {
        socket.send({
            type: MessageType.DashboardFollow,

            data: {
                user
            }
        });
    }

    function change(
        key: string,

        value: string
    ) {
        setSettings(current => ({
            ...current,

            [key]: value
        }));
    }

    return (
        <>
            <DashboardActions follow={follow} />

            <AlertSettingsPanel
                settings={settings}
                onChange={change}
            />

            <button onClick={save}>Guardar</button>

            <PlayingAlert alert={alerts.playing} />

            <PendingAlerts alerts={alerts.pending} />

            <AlertHistory alerts={alerts.history} />
        </>
    );
}
