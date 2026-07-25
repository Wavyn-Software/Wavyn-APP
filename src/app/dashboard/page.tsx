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
import AlertVisualEditor from "@/components/Alerts/AlertVisualEditor";
import AlertSettingsPanel from "@/components/Settings/AlertSettingsPanel";
import AlertRegistry from "@/shared/alerts/AlertRegistry";
import { getAlertSettingsKey } from "@/shared/alerts/alertSettings";
import { useState } from "react";

export default function Dashboard() {
    const socket = useSocket();

    const { alerts, reload } = useAlerts();

    const { settings, setSettings, save } = useSettings();
    const [selectedAlertType, setSelectedAlertType] = useState("follow");

    function follow(user: string) {
        socket.send({
            type: MessageType.DashboardFollow,

            data: {
                user
            }
        });
    }

    function subscribe(user: string) {
        socket.send({
            type: MessageType.DashboardSubscribe,

            data: {
                user,
                months: 6,
                tier: "2",
                isPrime: false,
                isResub: true
            }
        });
    }

    function raid(user: string) {
        socket.send({
            type: MessageType.DashboardRaid,

            data: {
                user,
                viewers: 320
            }
        });
    }

    function donation(user: string) {
        socket.send({
            type: MessageType.DashboardDonation,

            data: {
                user,
                amount: "$25"
            }
        });
    }

    function cheer(user: string) {
        socket.send({
            type: MessageType.DashboardCheer,

            data: {
                user,
                bits: 420
            }
        });
    }

    function giftedSubscription(user: string) {
        socket.send({
            type: MessageType.DashboardGiftedSubscription,

            data: {
                user,
                months: 3,
                tier: "3"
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

    const selectedAlert = AlertRegistry.find(alert => alert.id === selectedAlertType) ?? AlertRegistry[0];
    const settingsKey = getAlertSettingsKey(selectedAlert.id);
    const visualKey = `${settingsKey}.visual`;

    return (
        <>
            <DashboardActions
                follow={follow}
                subscribe={subscribe}
                raid={raid}
                donation={donation}
                cheer={cheer}
                giftedSubscription={giftedSubscription}
            />

            <AlertSettingsPanel
                settings={settings}
                onChange={change}
            />

            <button onClick={save}>Guardar</button>

            <div style={{ marginTop: 24 }}>
                <label>
                    Tipo de alerta
                    <select
                        value={selectedAlertType}
                        onChange={event => setSelectedAlertType(event.target.value)}
                    >
                        {AlertRegistry.map(alert => (
                            <option
                                key={alert.id}
                                value={alert.id}
                            >
                                {alert.title}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <AlertVisualEditor
                initialTitle={
                    settings[`${settingsKey}.title`] ??
                    selectedAlert.settings.fields.find(field => field.key === "title")?.placeholder ??
                    ""
                }
                initialMessage={
                    settings[`${settingsKey}.message`] ??
                    selectedAlert.settings.fields.find(field => field.key === "message")?.placeholder ??
                    ""
                }
                initialSound={settings[`${settingsKey}.sound`] ?? null}
                initialImage={settings[`${settingsKey}.image`] ?? null}
                initialVisualSettings={settings[visualKey] ?? null}
                onVisualSettingsChange={value => change(visualKey, value)}
            />

            <PlayingAlert alert={alerts.playing} />

            <PendingAlerts alerts={alerts.pending} />

            <AlertHistory alerts={alerts.history} />
        </>
    );
}
