// src/app/dashboard/page.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import useEvent from "@/core/events/useEvent";

import type { Alert } from "@/shared/models/Alert";

import useSocket from "@/core/socket/useSocket";
import useAlerts from "@/hooks/useAlerts";
import useSettings from "@/hooks/useSettings";

import AlertHistory from "@/components/Alerts/AlertHistory";
import AlertVisualEditor from "@/components/Alerts/AlertVisualEditor";
import PendingAlerts from "@/components/Alerts/PendingAlerts";
import PlayingAlert from "@/components/Alerts/PlayingAlert";

import DashboardActions from "@/components/Dashboard/DashboardActions";

import AlertSettingsPanel from "@/components/Settings/AlertSettingsPanel";

import AlertRegistry from "@/shared/alerts/AlertRegistry";
import { getAlertSettingsKey } from "@/shared/alerts/alertSettings";

import { MessageType } from "@/shared/socket/MessageType";

interface AlertSchedulerStatus {
    paused: boolean;
}

interface SubscriptionOptions {
    tier?: "1" | "2" | "3";

    months?: number;
}

interface SubscriptionGiftOptions {
    count: number;
}

interface RaidOptions {
    viewers: number;
}

interface DonationOptions {
    amount: string;
}

interface CheerOptions {
    bits: number;
}

export default function Dashboard() {
    const socket = useSocket();

    const [schedulerPaused, setSchedulerPaused] = useState(true);

    const { alerts, page, setPage, reload } = useAlerts();

    const { settings, setSettings, loading: settingsLoading, saving: settingsSaving } = useSettings();

    const [selectedAlertType, setSelectedAlertType] = useState("follow");

    const [showSavedMessage, setShowSavedMessage] = useState(false);

    const hasSaved = useRef(false);

    useEvent<AlertSchedulerStatus>(
        MessageType.AlertSchedulerStatus,

        data => {
            setSchedulerPaused(data.paused);
        }
    );

    useEffect(() => {
        if (!socket.connected) {
            return;
        }

        socket.send({
            type: MessageType.AlertSchedulerGetStatus,
            data: {}
        });
    }, [socket.connected]);

    useEffect(() => {
        if (settingsSaving) {
            hasSaved.current = true;

            setShowSavedMessage(false);

            return;
        }

        if (!hasSaved.current) {
            return;
        }

        setShowSavedMessage(true);

        const timeout = window.setTimeout(() => {
            setShowSavedMessage(false);

            hasSaved.current = false;
        }, 2000);

        return () => {
            window.clearTimeout(timeout);
        };
    }, [settingsSaving]);

    async function replayAlert(alert: Alert) {
        const response = await fetch(
            `/api/alerts/${alert.id}/replay`,

            {
                method: "POST"
            }
        );

        if (!response.ok) {
            return;
        }

        await reload();
    }

    async function cancelAlert(alert: Alert) {
        const response = await fetch(`/api/alerts/${alert.id}/cancel`, {
            method: "POST"
        });

        if (!response.ok) {
            return;
        }

        await reload();
    }

    function toggleScheduler() {
        socket.send({
            type: schedulerPaused ? MessageType.AlertSchedulerResume : MessageType.AlertSchedulerPause,

            data: {}
        });
    }

    function follow(user: string) {
        socket.send({
            type: MessageType.DashboardFollow,
            data: { user }
        });
    }

    function subscribe(user: string, options: SubscriptionOptions) {
        socket.send({
            type: MessageType.DashboardSubscribe,

            data: {
                user,

                months: options.months ?? 1,

                tier: options.tier
            }
        });
    }

    function raid(user: string, options: RaidOptions) {
        socket.send({
            type: MessageType.DashboardRaid,
            data: {
                user,
                viewers: options.viewers
            }
        });
    }

    function donation(user: string, options: DonationOptions) {
        socket.send({
            type: MessageType.DashboardDonation,
            data: {
                user,
                amount: options.amount
            }
        });
    }

    function cheer(user: string, options: CheerOptions) {
        socket.send({
            type: MessageType.DashboardCheer,
            data: {
                user,
                bits: options.bits
            }
        });
    }

    function giftedSubscription(user: string, options: SubscriptionGiftOptions) {
        socket.send({
            type: MessageType.DashboardGiftedSubscription,

            data: {
                user,
                count: options.count
            }
        });
    }

    function primeSubscription(user: string, options: SubscriptionOptions) {
        socket.send({
            type: MessageType.DashboardPrimeSubscription,

            data: {
                user,
                months: options.months ?? 1
            }
        });
    }

    const change = useCallback(
        (key: string, value: string) => {
            setSettings(current => {
                if (current[key] === value) {
                    return current;
                }

                return {
                    ...current,

                    [key]: value
                };
            });
        },
        [setSettings]
    );

    const selectedAlert = AlertRegistry.find(alert => alert.id === selectedAlertType) ?? AlertRegistry[0];

    const settingsKey = getAlertSettingsKey(selectedAlert.id);

    const visualKey = `${settingsKey}.visual`;

    const changeVisualSettings = useCallback(
        (value: string) => {
            change(visualKey, value);
        },
        [change, visualKey]
    );

    return (
        <main className="dashboard">
            <header className="dashboard-header">
                <div>
                    <h1 className="dashboard-title">Dashboard</h1>

                    <p className="dashboard-subtitle">Configura, prueba y supervisa tus alertas.</p>
                </div>

                <div className="dashboard-header-status">
                    <AnimatePresence mode="wait">
                        {(settingsSaving || showSavedMessage) && (
                            <motion.div
                                key={settingsSaving ? "saving" : "saved"}
                                className={`dashboard-autosave ${
                                    settingsSaving ? "dashboard-autosave--saving" : "dashboard-autosave--saved"
                                }`}
                                initial={{
                                    opacity: 0,
                                    y: -4,
                                    scale: 0.98
                                }}
                                animate={{
                                    opacity: 1,
                                    y: 0,
                                    scale: 1
                                }}
                                exit={{
                                    opacity: 0,
                                    y: -4,
                                    scale: 0.98
                                }}
                                transition={{
                                    duration: 0.2,
                                    ease: "easeOut"
                                }}
                            >
                                {settingsSaving ? (
                                    <>
                                        <span className="dashboard-autosave-spinner" />

                                        <span>Guardando...</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="dashboard-autosave-check">✓</span>

                                        <span>Cambios guardados automáticamente</span>
                                    </>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <div
                        className={`dashboard-connection ${
                            socket.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                        }`}
                    >
                        <span className="dashboard-connection-dot" />

                        {socket.connected ? "Conectado" : "Desconectado"}
                    </div>
                </div>
            </header>

            <section className="dashboard-actions">
                <DashboardActions
                    follow={follow}
                    subscribe={subscribe}
                    raid={raid}
                    donation={donation}
                    cheer={cheer}
                    giftedSubscription={giftedSubscription}
                    primeSubscription={primeSubscription}
                />
            </section>

            <div className="dashboard-workspace">
                <aside className="dashboard-settings">
                    <div className="dashboard-sectionHeader">
                        <div>
                            <span className="dashboard-sectionEyebrow">Configuración</span>

                            <h2>Editar alerta</h2>
                        </div>
                    </div>

                    <div className="dashboard-alertSelector">
                        <label className="dashboard-alertSelectorLabel">
                            Tipo de alerta
                            <select
                                className="dashboard-alertSelectorSelect"
                                value={selectedAlertType}
                                onChange={event => setSelectedAlertType(event.target.value)}
                            >
                                {AlertRegistry.map(alert => {
                                    const enabledKey = `${getAlertSettingsKey(alert.id)}.enabled`;

                                    const enabled = settings[enabledKey] !== "false";

                                    return (
                                        <option
                                            key={alert.id}
                                            value={alert.id}
                                        >
                                            {alert.icon} {alert.title} — {enabled ? "Activada" : "Desactivada"}
                                        </option>
                                    );
                                })}
                            </select>
                        </label>
                    </div>

                    {settingsLoading ? (
                        <div className="alert-editor-loading">
                            <div className="alert-editor-loading-spinner" />

                            <div className="alert-editor-loading-content">
                                <strong>Cargando configuración</strong>
                                <span>Preparando la configuración...</span>
                            </div>
                        </div>
                    ) : (
                        <AlertSettingsPanel
                            alert={selectedAlert}
                            settings={settings}
                            onChange={change}
                        />
                    )}
                </aside>

                <section className="dashboard-editor">
                    <div className="dashboard-sectionHeader">
                        <div>
                            <span className="dashboard-sectionEyebrow">Diseño</span>

                            <h2>Editor visual</h2>
                        </div>
                    </div>

                    {settingsLoading ? (
                        <div className="alert-editor-loading">
                            <div className="alert-editor-loading-spinner" />

                            <div className="alert-editor-loading-content">
                                <strong>Cargando configuración</strong>
                                <span>Preparando el editor visual...</span>
                            </div>
                        </div>
                    ) : (
                        <AlertVisualEditor
                            key={selectedAlert.id}
                            alertType={selectedAlert.id}
                            title={
                                settings[`${settingsKey}.title`] ??
                                selectedAlert.settings.fields.find(field => field.key === "title")?.placeholder ??
                                ""
                            }
                            message={
                                settings[`${settingsKey}.message`] ??
                                selectedAlert.settings.fields.find(field => field.key === "message")?.placeholder ??
                                ""
                            }
                            sound={settings[`${settingsKey}.sound`] ?? null}
                            image={settings[`${settingsKey}.image`] ?? null}
                            initialVisualSettings={settings[visualKey] ?? null}
                            onVisualSettingsChange={changeVisualSettings}
                        />
                    )}
                </section>
            </div>

            <section className="dashboard-activity">
                <div className="dashboard-activity-header">
                    <span className="dashboard-sectionEyebrow">Actividad</span>

                    <h2>Estado de las alertas</h2>
                </div>

                <div className="dashboard-alerts">
                    <div className="dashboard-alerts-playing">
                        <PlayingAlert alert={alerts.playing} />
                    </div>

                    <div className="dashboard-alerts-pending">
                        <PendingAlerts
                            alerts={alerts.pending}
                            paused={schedulerPaused}
                            onTogglePause={toggleScheduler}
                            onCancel={cancelAlert}
                        />
                    </div>

                    <div className="dashboard-alerts-history">
                        <AlertHistory
                            alerts={alerts.history.items}
                            page={page}
                            total={alerts.history.total}
                            totalPages={alerts.history.totalPages}
                            onPageChange={setPage}
                            onReplay={replayAlert}
                        />
                    </div>
                </div>
            </section>
        </main>
    );
}
