// src/app/dashboard/page.tsx
"use client";

import { Code2, House } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import useAutosaveStatus from "@/hooks/useAutosaveStatus";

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

import AlertSettingsPanel from "@/components/Alerts/AlertSettingsPanel";

import { getAlerts } from "@/shared/alerts/AlertRegistry";
import { getAlertSettingsKey } from "@/shared/alerts/alertSettings";

import { MessageType } from "@/shared/socket/MessageType";

import ApplicationStatus from "@/components/Dashboard/ApplicationStatus";
import StreamElementsConnectionButton from "@/components/StreamElements/StreamElementsConnectionButton";
import useAlertVariant from "@/hooks/useAlertVariant";
import { Platform } from "@/shared/platform/Platform";

import { siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import SettingSelect from "@/components/Settings/SettingSelect";
import type { UserData } from "@/shared/models/UserData";

interface AlertSchedulerStatus {
    paused: boolean;
}

interface SubscriptionOptions {
    tier?: "1" | "2" | "3" | "prime";
    months?: number;
    message?: string;
}

interface SubscriptionGiftOptions {
    count: number;
}

interface RaidOptions {
    viewers: number;
}

interface TipOptions {
    amount: number;
    currency: string;
    message?: string;
}

interface CheerOptions {
    bits: number;
    message?: string;
}

export default function Dashboard() {
    const socket = useSocket();

    const [selectedVariantId, setSelectedVariantId] = useState("default");

    const [schedulerPaused, setSchedulerPaused] = useState(true);
    const [alertOverlayConnected, setAlertOverlayConnected] = useState<boolean | null>(null);

    const { alerts, page, setPage, reload } = useAlerts();

    const { settings, setSettings, loading: settingsLoading, saving: settingsSaving } = useSettings();

    const [selectedAlertType, setSelectedAlertType] = useState("follow");
    const [selectedActionPlatform, setSelectedActionPlatform] = useState<Platform>(Platform.Twitch);
    const [selectedEditPlatform, setSelectedEditPlatform] = useState<Platform>(Platform.Twitch);

    const autosaveStatus = useAutosaveStatus(settingsSaving);

    useEvent<AlertSchedulerStatus>(
        MessageType.AlertSchedulerStatus,

        data => {
            setSchedulerPaused(data.paused);
        }
    );

    useEvent<{ connected: boolean }>(MessageType.AlertOverlayStatus, data => {
        setAlertOverlayConnected(data.connected);
    });

    useEffect(() => {
        if (!socket.connected) {
            return;
        }

        socket.send({
            type: MessageType.AlertSchedulerGetStatus,
            data: {}
        });

        socket.send({
            type: MessageType.AlertOverlayGetStatus,
            data: {}
        });
    }, [socket.connected]);

    useEffect(() => {
        setSelectedVariantId("default");
    }, [selectedAlertType, selectedEditPlatform]);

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

    function follow(user: UserData) {
        socket.send({
            type: MessageType.DashboardFollow,
            data: { platform: selectedActionPlatform, user }
        });
    }

    function subscribe(user: UserData, options: SubscriptionOptions) {
        socket.send({
            type: MessageType.DashboardSubscribe,

            data: {
                platform: selectedActionPlatform,
                user,

                months: options.months ?? 1,

                tier: options.tier,

                message: options.message ?? ""
            }
        });
    }

    function raid(user: UserData, options: RaidOptions) {
        socket.send({
            type: MessageType.DashboardRaid,
            data: {
                platform: selectedActionPlatform,
                user,
                viewers: options.viewers
            }
        });
    }

    function tip(user: UserData, options: TipOptions) {
        socket.send({
            type: MessageType.DashboardTip,
            data: {
                platform: selectedActionPlatform,
                user,
                amount: options.amount,
                currency: options.currency,
                message: options.message ?? ""
            }
        });
    }

    function cheer(user: UserData, options: CheerOptions) {
        socket.send({
            type: MessageType.DashboardCheer,
            data: {
                platform: selectedActionPlatform,
                user,
                bits: options.bits,
                message: options.message ?? ""
            }
        });
    }

    function subscribeGifted(user: UserData, options: SubscriptionGiftOptions) {
        socket.send({
            type: MessageType.DashboardSubscribeGifted,

            data: {
                platform: selectedActionPlatform,
                user,
                count: options.count
            }
        });
    }

    function subscribePrime(user: UserData, options: SubscriptionOptions) {
        socket.send({
            type: MessageType.DashboardSubscribePrime,

            data: {
                platform: selectedActionPlatform,
                user,
                months: options.months ?? 1
            }
        });
    }

    const changeSetting = useCallback(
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

    const handleEditPlatformChange = useCallback((platform: Platform) => {
        const alertsForPlatform = getAlerts(platform);

        setSelectedEditPlatform(platform);
        setSelectedAlertType(alertsForPlatform[0]?.id ?? "");
    }, []);

    const alertsForPlatform = getAlerts(selectedEditPlatform);

    const selectedAlert = alertsForPlatform.find(alert => alert.id === selectedAlertType) ?? alertsForPlatform[0] ?? null;

    const {
        variants,
        variant: currentVariant,
        update: updateVariant,
        create: createVariant,
        duplicate: duplicateVariant,
        remove: removeVariant
    } = useAlertVariant({
        platform: selectedEditPlatform,
        alertType: selectedAlert.id,
        variantId: selectedVariantId,
        settings,
        setSettings
    });

    const handleCreateVariant = useCallback(() => {
        const id = createVariant();

        setSelectedVariantId(id);
    }, [createVariant]);

    const handleDuplicateVariant = useCallback(() => {
        const id = duplicateVariant(selectedVariantId);

        setSelectedVariantId(id);
    }, [duplicateVariant, selectedVariantId, currentVariant]);

    const handleRemoveVariant = useCallback(() => {
        removeVariant(selectedVariantId);

        setSelectedVariantId("default");
    }, [removeVariant, selectedVariantId]);

    return (
        <main className="dashboard">
            <header className="dashboard-header">
                <div className="dashboard-header-left">
                    <Link
                        href="/"
                        className="dashboard-header-home"
                    >
                        <House size={16} />
                        Inicio
                    </Link>

                    <div>
                        <h1 className="dashboard-title">Dashboard</h1>

                        <p className="dashboard-subtitle">Configura, prueba y supervisa tus alertas.</p>
                    </div>
                </div>

                <div className="dashboard-header-status">
                    <div className="dashboard-header-actions">
                        <AutosaveStatus status={autosaveStatus} />

                        <Link href="/custom/alerts" className="custom-editor__shortcut">
                            <Code2 size={15} /> Código personalizado
                        </Link>
                    </div>

                    <ApplicationStatus>
                        <StreamElementsConnectionButton
                            platform={Platform.Twitch}
                            icon={siTwitch}
                        />

                        <StreamElementsConnectionButton
                            platform={Platform.Kick}
                            icon={siKick}
                        />

                        <StreamElementsConnectionButton
                            platform={Platform.YouTube}
                            icon={siYoutube}
                        />
                    </ApplicationStatus>
                </div>
            </header>

            <section className="dashboard-actions">
                <DashboardActions
                    platform={selectedActionPlatform}
                    onPlatformChange={setSelectedActionPlatform}
                    follow={follow}
                    subscribe={subscribe}
                    raid={raid}
                    tip={tip}
                    cheer={cheer}
                    subscribeGifted={subscribeGifted}
                    subscribePrime={subscribePrime}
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
                        <div className="dashboard-editor-platforms">
                            <button
                                type="button"
                                className={`dashboard-editor-platform ${
                                    selectedEditPlatform === Platform.Twitch ? "dashboard-editor-platform--active" : ""
                                }`}
                                onClick={() => handleEditPlatformChange(Platform.Twitch)}
                            >
                                <SimpleIconComponent
                                    icon={siTwitch}
                                    size={16}
                                />

                                <span>Twitch</span>
                            </button>

                            <button
                                type="button"
                                className={`dashboard-editor-platform ${
                                    selectedEditPlatform === Platform.Kick ? "dashboard-editor-platform--active" : ""
                                }`}
                                onClick={() => handleEditPlatformChange(Platform.Kick)}
                            >
                                <SimpleIconComponent
                                    icon={siKick}
                                    size={16}
                                />

                                <span>Kick</span>
                            </button>

                            <button
                                type="button"
                                className={`dashboard-editor-platform ${
                                    selectedEditPlatform === Platform.YouTube ? "dashboard-editor-platform--active" : ""
                                }`}
                                onClick={() => handleEditPlatformChange(Platform.YouTube)}
                            >
                                <SimpleIconComponent
                                    icon={siYoutube}
                                    size={16}
                                />

                                <span>YouTube</span>
                            </button>
                        </div>

                        <label className="dashboard-alertSelectorLabel">
                            Tipo de alerta
                            <SettingSelect
                                value={selectedAlertType}
                                onChange={setSelectedAlertType}
                                options={alertsForPlatform.map(alert => {
                                    const enabledKey = `streamelements.${selectedEditPlatform}.${getAlertSettingsKey(alert.id)}.enabled`;

                                    const enabled = settings[enabledKey] !== "false";

                                    return {
                                        value: alert.id,
                                        label: `${alert.icon} ${alert.title}`,
                                        tag: enabled ? "Activada" : "Desactivada"
                                    };
                                })}
                            />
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
                            platform={selectedEditPlatform}
                            alert={selectedAlert}
                            settings={settings}
                            variant={currentVariant}
                            variants={variants}
                            selectedVariantId={selectedVariantId}
                            onSelectedVariantChange={setSelectedVariantId}
                            onCreateVariant={handleCreateVariant}
                            onDuplicateVariant={handleDuplicateVariant}
                            onRemoveVariant={handleRemoveVariant}
                            onSettingChange={changeSetting}
                            onVariantChange={updateVariant}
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
                            key={`${selectedAlert.id}-${selectedVariantId}`}
                            alertType={selectedAlert.id}
                            platform={selectedEditPlatform}
                            variant={currentVariant}
                            onVisualSettingsChange={visual =>
                                updateVariant({
                                    visual
                                })
                            }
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
                            overlayConnected={alertOverlayConnected}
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
