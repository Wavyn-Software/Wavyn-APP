// src/components/Alerts/Queue/PendingAlerts.tsx

import { Clock3, Pause, Play } from "lucide-react";

import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import StableLabel from "@wavyn/core/components/ui/StableLabel";

import { t } from "@wavyn/core/i18n";
import type { Alert } from "@/shared/models/Alert";

import AlertCard from "@/components/Alerts/Queue/AlertCard";

interface Props {
    alerts: Alert[];

    /** Muestra un esqueleto mientras se cargan las alertas. */
    loading?: boolean;

    paused: boolean;
    overlayConnected: boolean | null;

    onTogglePause(): void;

    onCancel(alert: Alert): void;
}

export default function PendingAlerts({
    alerts,
    loading = false,
    paused,
    overlayConnected,
    onTogglePause,
    onCancel
}: Readonly<Props>) {
    return (
        <div className="alert-pending">
            <div className="alert-list-header">
                <div className="alert-list-title">
                    <Clock3 size={17} />

                    <h2>{t("app.pendingAlerts.pending")}</h2>
                </div>

                <div className="alert-list-header-actions">
                    <span className="alert-list-count">{alerts.length}</span>

                    <button
                        type="button"
                        className={`alert-queue-toggle ${paused ? "alert-queue-toggle--paused" : "alert-queue-toggle--active"}`}
                        title={paused ? t("app.pendingAlerts.resumeAlerts") : t("app.alertsPauseToggle.pauseAlerts")}
                        aria-label={paused ? t("app.pendingAlerts.resumeAlerts") : t("app.alertsPauseToggle.pauseAlerts")}
                        aria-pressed={!paused}
                        onClick={onTogglePause}
                    >
                        {/* El estado en el que están, no lo que hace el botón (eso lo dice al pasar por encima) */}
                        <StableLabel
                            icon={paused ? <Pause size={13} /> : <Play size={13} />}
                            options={[t("app.alertCard.playing"), t("app.pendingAlerts.paused")]}
                            current={paused ? 1 : 0}
                        />
                    </button>
                </div>
            </div>

            {overlayConnected === false && alerts.length > 0 && (
                <div
                    className="alert-pending-overlay-status"
                    role="status"
                >
                    {t("app.pendingAlerts.theOverlayIsDisconnectedTheAlerts")}
                </div>
            )}

            {loading ? (
                <SkeletonList count={2} />
            ) : alerts.length === 0 ? (
                <div className="alert-list-empty">
                    <Clock3 size={24} />

                    <span>{t("app.pendingAlerts.thereAreNoPendingAlerts")}</span>
                </div>
            ) : (
                <div className="alert-list">
                    {alerts.map(alert => (
                        <AlertCard
                            key={alert.id}
                            alert={alert}
                            onCancel={onCancel}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
