// src/app/dashboard/page.tsx
"use client";

import useSocket from "@/core/socket/useSocket";
import useSettings from "@/hooks/useSettings";
import AlertSettings from "@/shared/settings/AlertSettings";
import { MessageType } from "@/shared/socket/MessageType";
import SettingField from "@/components/Settings/SettingField";
import useAlerts from "@/hooks/useAlerts";
import PlayingAlert from "@/components/Alerts/PlayingAlert";
import PendingAlerts from "@/components/Alerts/PendingAlerts";
import AlertHistory from "@/components/Alerts/AlertHistory";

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
            <h1>Pruebas</h1>

            <button onClick={() => follow("Pepito")}>Pepito</button>

            <button onClick={() => follow("Juan")}>Juan</button>

            <button onClick={() => follow("Ana")}>Ana</button>

            <hr />

            {Object.entries(AlertSettings).map(([section, fields]) => (
                <section key={section}>
                    <h1>{section}</h1>

                    {fields.map(field => {
                        const key = `${section}.${field.key}`;

                        return (
                            <SettingField
                                key={key}
                                label={field.label}
                                description={field.description}
                                placeholder={field.placeholder}
                                type={field.type}
                                value={settings[key] ?? ""}
                                onChange={(value: string) => change(key, value)}
                            />
                        );
                    })}
                </section>
            ))}

            <button onClick={save}>Guardar</button>

            <hr />

            <PlayingAlert alert={alerts.playing} />

            <PendingAlerts alerts={alerts.pending} />

            <AlertHistory alerts={alerts.history} />
        </>
    );
}
