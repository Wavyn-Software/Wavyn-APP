// src/routes/(panel)/panel/alerts/page.tsx

import { t } from "@wavyn/core/i18n";
import { Radio } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import AlertCard from "@/components/Alerts/Queue/AlertCard";
import AlertsPauseToggle from "@/components/Alerts/AlertsPauseToggle";
import Pagination from "@wavyn/core/components/ui/Pagination";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";

import useAlerts from "@/hooks/useAlerts";

import type { Alert } from "@/shared/models/Alert";

const ALERTS_PER_PAGE = 30;

/** Hora del evento en la plataforma (no la de cuando se mostró la alerta). */
function getAlertTimestamp(alert: Alert) {
    return alert.created_at;
}

export default function AlertsPanel() {
    const { alerts, loading, runAction } = useAlerts();

    const [page, setPage] = useState(1);

    /*
     * Pendientes e historial se muestran como una única lista
     * de actividad, de la más reciente a la más antigua.
     */
    const activity = useMemo(
        () => [...alerts.pending, ...alerts.history.items].sort((a, b) => getAlertTimestamp(b) - getAlertTimestamp(a)),
        [alerts.pending, alerts.history.items]
    );

    const totalPages = Math.max(1, Math.ceil(activity.length / ALERTS_PER_PAGE));

    const paginatedActivity = useMemo(() => {
        const start = (page - 1) * ALERTS_PER_PAGE;

        return activity.slice(start, start + ALERTS_PER_PAGE);
    }, [activity, page]);

    useEffect(() => {
        if (page > totalPages) {
            setPage(totalPages);
        }
    }, [page, totalPages]);

    return (
        <PanelPage
            icon={Radio}
            title={t("app.getMetadata.alerts")}
            actions={<AlertsPauseToggle />}
        >
            <PanelSection
                title={t("app.alertCard.playing")}
                description={t("app.alerts.alertBeingShownOnTheOverlay")}
            >
                {loading ? (
                    <SkeletonList count={1} />
                ) : alerts.playing ? (
                    <AlertCard alert={alerts.playing} />
                ) : (
                    <p className="panel-empty">{t("app.alerts.noAlertIsPlaying")}</p>
                )}
            </PanelSection>

            <PanelSection
                title={t("app.alerts.activity")}
                description={t("app.alerts.pendingAndAlreadyShownAlertsFrom")}
                actions={<span className="panel-pill">{t("app.alertsPanel.pending", { count: alerts.pending.length })}</span>}
            >
                {activity.length > ALERTS_PER_PAGE && (
                    <Pagination
                        page={page}
                        totalPages={totalPages}
                        onChange={setPage}
                    />
                )}

                {loading ? (
                    <SkeletonList count={4} />
                ) : activity.length === 0 ? (
                    <p className="panel-empty">{t("app.alerts.thereIsNoActivity")}</p>
                ) : (
                    <div className="alert-list">
                        {paginatedActivity.map(alert => (
                            <AlertCard
                                key={alert.id}
                                alert={alert}
                                onCancel={item => void runAction(item, "cancel")}
                                onReplay={item => void runAction(item, "replay")}
                            />
                        ))}
                    </div>
                )}
            </PanelSection>
        </PanelPage>
    );
}
