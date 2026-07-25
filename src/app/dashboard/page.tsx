// src/app/dashboard/page.tsx
"use client";

import { useState } from "react";

import useSocket from "@/core/socket/useSocket";
import useSettings from "@/hooks/useSettings";
import useAlerts from "@/hooks/useAlerts";

import PlayingAlert from "@/components/Alerts/PlayingAlert";
import PendingAlerts from "@/components/Alerts/PendingAlerts";
import AlertHistory from "@/components/Alerts/AlertHistory";
import AlertVisualEditor from "@/components/Alerts/AlertVisualEditor";

import DashboardActions from "@/components/Dashboard/DashboardActions";

import AlertSettingsPanel from "@/components/Settings/AlertSettingsPanel";

import AlertRegistry from "@/shared/alerts/AlertRegistry";
import { getAlertSettingsKey } from "@/shared/alerts/alertSettings";

import { MessageType } from "@/shared/socket/MessageType";

export default function Dashboard() {
    const socket = useSocket();

    const { alerts } = useAlerts();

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

    function change(key: string, value: string) {
        setSettings(current => ({
            ...current,

            [key]: value
        }));
    }

    const selectedAlert = AlertRegistry.find(alert => alert.id === selectedAlertType) ?? AlertRegistry[0];

    const settingsKey = getAlertSettingsKey(selectedAlert.id);

    const visualKey = `${settingsKey}.visual`;

    return (
        <main className="dashboard">
            <section className="dashboard-actions">
                <DashboardActions
                    follow={follow}
                    subscribe={subscribe}
                    raid={raid}
                    donation={donation}
                    cheer={cheer}
                    giftedSubscription={giftedSubscription}
                />
            </section>

            <section className="dashboard-settings">
                <AlertSettingsPanel
                    settings={settings}
                    onChange={change}
                />

                <div className="dashboard-settings-save">
                    <button
                        type="button"
                        className="dashboard-settings-saveButton"
                        onClick={save}
                    >
                        Guardar
                    </button>
                </div>
            </section>

            <section className="dashboard-editor">
                <div className="dashboard-alertSelector">
                    <label className="dashboard-alertSelectorLabel">
                        Tipo de alerta
                        <select
                            className="dashboard-alertSelectorSelect"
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
            </section>

            <section className="dashboard-alerts">
                <div className="dashboard-alerts-playing">
                    <PlayingAlert alert={alerts.playing} />
                </div>

                <div className="dashboard-alerts-pending">
                    <PendingAlerts alerts={alerts.pending} />
                </div>

                <div className="dashboard-alerts-history">
                    <AlertHistory alerts={alerts.history} />
                </div>
            </section>
        </main>
    );
}
