// src/routes/(config)/config/alerts/page.tsx

import { Code2, Radio } from "lucide-react";
import { t } from "@wavyn/core/i18n";
import { eventTypeColor, eventTypeIcon } from "@/lib/eventIcons";
import { Link } from "react-router";
import { useCallback, useEffect, useState } from "react";

import AlertHistory from "@/components/Alerts/Queue/AlertHistory";
import AlertSettingsPanel from "@/components/Alerts/Settings/AlertSettingsPanel";
import AlertVisualEditor from "@/components/Alerts/VisualEditor/AlertVisualEditor";
import PendingAlerts from "@/components/Alerts/Queue/PendingAlerts";
import PlayingAlert from "@/components/Alerts/Queue/PlayingAlert";
import AlertsPauseToggle from "@/components/Alerts/AlertsPauseToggle";
import AlertTestActions from "@/components/Alerts/AlertTestActions";
import { PanelField } from "@wavyn/core/components/Panel/Fields";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import PlatformTabs from "@wavyn/core/components/Panel/PlatformTabs";
import Skeleton, { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import Select from "@wavyn/core/components/ui/Select";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";
import useAlerts from "@/hooks/useAlerts";
import useAlertVariant from "@/hooks/useAlertVariant";
import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";
import useSettings from "@/hooks/useSettings";

import { getAlerts } from "@/shared/alerts/AlertRegistry";
import { getAlertSettingsKey } from "@/shared/alerts/alertSettings";
import type { Alert } from "@/shared/models/Alert";
import type { UserData } from "@/shared/models/UserData";
import { Platform } from "@wavyn/core/shared/Platform";
import { MessageType } from "@/shared/socket/MessageType";
import { TUTORIALS } from "@/lib/tutorials";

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

interface AlertSchedulerStatus {
    paused: boolean;
}

/**
 * Configuración de las alertas: simular eventos, editar cada alerta (textos,
 * sonido, imagen y variantes), su editor visual y el estado de las alertas.
 */
export default function AlertsConfigPage() {
    const { connected, send } = useSocket();

    const { settings, setSettings, loading: settingsLoading, saving: settingsSaving } = useSettings();

    const [selectedAlertType, setSelectedAlertType] = useState("follow");
    const [selectedActionPlatform, setSelectedActionPlatform] = useState<Platform>(Platform.Twitch);
    const [selectedEditPlatform, setSelectedEditPlatform] = useState<Platform>(Platform.Twitch);

    // La variante elegida es de una alerta de una plataforma: en cualquier otra, la de por defecto.
    const variantOwner = `${selectedEditPlatform}:${selectedAlertType}`;
    const [selectedVariant, setSelectedVariant] = useState({ owner: variantOwner, id: "default" });
    const selectedVariantId = selectedVariant.owner === variantOwner ? selectedVariant.id : "default";
    const setSelectedVariantId = useCallback((id: string) => setSelectedVariant({ owner: variantOwner, id }), [variantOwner]);

    // ---------------------------------------------------------------- estado de las alertas

    const { alerts, loading: alertsLoading, page, setPage, runAction } = useAlerts();

    const [schedulerPaused, setSchedulerPaused] = useState(true);
    const [alertOverlayConnected, setAlertOverlayConnected] = useState<boolean | null>(null);

    useEvent<AlertSchedulerStatus>(MessageType.AlertSchedulerStatus, data => {
        setSchedulerPaused(data.paused);
    });

    useEvent<{ connected: boolean }>(MessageType.AlertOverlayStatus, data => {
        setAlertOverlayConnected(data.connected);
    });

    useEffect(() => {
        if (!connected) {
            return;
        }

        send({ type: MessageType.AlertSchedulerGetStatus, data: {} });
        send({ type: MessageType.AlertOverlayGetStatus, data: {} });
    }, [connected, send]);

    const replayAlert = (alert: Alert) => void runAction(alert, "replay");
    const cancelAlert = (alert: Alert) => void runAction(alert, "cancel");

    function toggleScheduler() {
        send({
            type: schedulerPaused ? MessageType.AlertSchedulerResume : MessageType.AlertSchedulerPause,
            data: {}
        });
    }

    // ---------------------------------------------------------------- simular eventos

    function follow(user: UserData) {
        send({
            type: MessageType.DashboardFollow,
            data: { platform: selectedActionPlatform, user }
        });
    }

    function subscribe(user: UserData, options: SubscriptionOptions) {
        send({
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
        send({
            type: MessageType.DashboardRaid,
            data: { platform: selectedActionPlatform, user, viewers: options.viewers }
        });
    }

    function tip(user: UserData, options: TipOptions) {
        send({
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
        send({
            type: MessageType.DashboardCheer,
            data: { platform: selectedActionPlatform, user, bits: options.bits, message: options.message ?? "" }
        });
    }

    function subscribeGifted(user: UserData, options: SubscriptionGiftOptions) {
        send({
            type: MessageType.DashboardSubscribeGifted,
            data: { platform: selectedActionPlatform, user, count: options.count }
        });
    }

    function subscribePrime(user: UserData, options: SubscriptionOptions) {
        send({
            type: MessageType.DashboardSubscribePrime,
            data: { platform: selectedActionPlatform, user, months: options.months ?? 1 }
        });
    }

    // Puntos: recompensa de prueba ("test"), para las variantes generales; las de una recompensa concreta no aplican.
    function redemption(user: UserData, options: { reward: string; cost: number; message?: string }) {
        send({
            type: MessageType.DashboardRedemption,
            data: {
                platform: selectedActionPlatform,
                user,
                reward: options.reward,
                rewardId: "test",
                cost: options.cost,
                message: options.message ?? ""
            }
        });
    }

    function kicks(user: UserData, options: { kicks: number; gift: string; message?: string }) {
        send({
            type: MessageType.DashboardKicks,
            data: {
                platform: selectedActionPlatform,
                user,
                kicks: options.kicks,
                gift: options.gift,
                message: options.message ?? ""
            }
        });
    }

    // ---------------------------------------------------------------- editar alerta

    const changeSetting = useCallback(
        (key: string, value: string) => {
            setSettings(current => (current[key] === value ? current : { ...current, [key]: value }));
        },
        [setSettings]
    );

    const handleEditPlatformChange = useCallback((platform: Platform) => {
        setSelectedEditPlatform(platform);
        setSelectedAlertType(getAlerts(platform)[0]?.id ?? "");
    }, []);

    const alertsForPlatform = getAlerts(selectedEditPlatform);

    const selectedAlert = alertsForPlatform.find(alert => alert.id === selectedAlertType) ?? alertsForPlatform[0] ?? null;

    const {
        variants,
        variant: currentVariant,
        update: updateVariant,
        create: createVariant,
        duplicate: duplicateVariant,
        remove: removeVariant,
        changeRewardAlerts
    } = useAlertVariant({
        platform: selectedEditPlatform,
        alertType: selectedAlert.id,
        variantId: selectedVariantId,
        settings,
        setSettings
    });

    const handleCreateVariant = useCallback(
        (conditions?: AlertSettingsVariant["conditions"]) => {
            setSelectedVariantId(createVariant(conditions));
        },
        [createVariant, setSelectedVariantId]
    );

    const handleDuplicateVariant = useCallback(
        (conditions?: AlertSettingsVariant["conditions"]) => {
            setSelectedVariantId(duplicateVariant(selectedVariantId, conditions));
        },
        [duplicateVariant, selectedVariantId, setSelectedVariantId]
    );

    const handleRemoveVariant = useCallback(() => {
        removeVariant(selectedVariantId);
        setSelectedVariantId("default");
    }, [removeVariant, selectedVariantId, setSelectedVariantId]);

    return (
        <PanelPage
            icon={Radio}
            title={t("app.getMetadata.alerts")}
            saving={settingsSaving}
            className="panel--alerts-config"
            tutorial={TUTORIALS.alerts}
            actions={
                <>
                    <AlertsPauseToggle />

                    <Link
                        to="/custom/alerts"
                        className="panel-button"
                    >
                        <Code2 size={14} /> {t("app.codeTabsEditor.customCode")}
                    </Link>
                </>
            }
        >
            <AlertTestActions
                platform={selectedActionPlatform}
                onPlatformChange={setSelectedActionPlatform}
                follow={follow}
                subscribe={subscribe}
                raid={raid}
                tip={tip}
                cheer={cheer}
                subscribeGifted={subscribeGifted}
                subscribePrime={subscribePrime}
                redemption={redemption}
                kicks={kicks}
            />

            <div className="dashboard-workspace">
                <PanelSection
                    title={t("app.alerts.editAlert")}
                    description={t("app.alerts.textsSoundImageAndVariantsOf")}
                    className="dashboard-settings"
                >
                    <PlatformTabs
                        compact
                        value={selectedEditPlatform}
                        onChange={handleEditPlatformChange}
                    />

                    <PanelField label={t("app.alerts.alertType")}>
                        <Select
                            value={selectedAlertType}
                            onChange={setSelectedAlertType}
                            options={alertsForPlatform.map(alert => {
                                const enabledKey = `streamelements.${selectedEditPlatform}.${getAlertSettingsKey(alert.id)}.enabled`;

                                return {
                                    value: alert.id,
                                    // Mismo icono que en el feed, el Multi Chat y la cola (src/lib/eventIcons.ts).
                                    label: alert.title,
                                    icon: eventTypeIcon(alert.id),
                                    iconColor: eventTypeColor(alert.id),
                                    tag: settings[enabledKey] !== "false" ? t("app.alerts.on") : t("app.alerts.off")
                                };
                            })}
                        />
                    </PanelField>

                    {settingsLoading ? (
                        <SkeletonList
                            count={4}
                            height={60}
                        />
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
                            onRewardAlertsChange={changeRewardAlerts}
                            onSettingChange={changeSetting}
                            onVariantChange={updateVariant}
                        />
                    )}
                </PanelSection>

                <PanelSection
                    title={t("app.alerts.visualEditor")}
                    description={t("app.alerts.previewAndStyleOfTheSelected")}
                    className="dashboard-editor"
                >
                    {settingsLoading ? (
                        <div
                            className="dashboard-editor-skeleton"
                            role="status"
                            aria-label={t("app.alerts.preparingTheVisualEditor")}
                        >
                            <Skeleton height={260} />

                            <SkeletonList
                                count={3}
                                height={70}
                            />
                        </div>
                    ) : (
                        <AlertVisualEditor
                            key={`${selectedAlert.id}-${selectedVariantId}`}
                            alertType={selectedAlert.id}
                            platform={selectedEditPlatform}
                            variant={currentVariant}
                            onVisualSettingsChange={visual => updateVariant({ visual })}
                        />
                    )}
                </PanelSection>
            </div>

            <PanelSection
                title={t("app.alerts.alertStatus")}
                description={t("app.alerts.alertPlayingPendingQueueAndHistory")}
                className="dashboard-activity"
            >
                <div className="dashboard-alerts">
                    <PlayingAlert alert={alerts.playing} />

                    <PendingAlerts
                        alerts={alerts.pending}
                        loading={alertsLoading}
                        paused={schedulerPaused}
                        overlayConnected={alertOverlayConnected}
                        onTogglePause={toggleScheduler}
                        onCancel={cancelAlert}
                    />

                    <AlertHistory
                        alerts={alerts.history.items}
                        loading={alertsLoading}
                        page={page}
                        total={alerts.history.total}
                        totalPages={alerts.history.totalPages}
                        onPageChange={setPage}
                        onReplay={replayAlert}
                    />
                </div>
            </PanelSection>
        </PanelPage>
    );
}
