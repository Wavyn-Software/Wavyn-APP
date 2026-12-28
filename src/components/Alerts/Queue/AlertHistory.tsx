// src/components/Alerts/Queue/AlertHistory.tsx

import { History } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import type { Alert } from "@/shared/models/Alert";

import Pagination from "@wavyn/core/components/ui/Pagination";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";
import AlertCard from "@/components/Alerts/Queue/AlertCard";

interface Props {
    alerts: Alert[];

    /** Muestra un esqueleto mientras se cargan las alertas. */
    loading?: boolean;

    page: number;

    total: number;

    totalPages: number;

    onPageChange(page: number): void;

    onReplay(alert: Alert): void;
}

export default function AlertHistory({
    alerts,
    loading = false,
    page,
    total,
    totalPages,
    onPageChange,
    onReplay
}: Readonly<Props>) {
    const pagination = (
        <Pagination
            page={page}
            totalPages={totalPages}
            onChange={onPageChange}
        />
    );

    return (
        <div className="alert-history">
            <div className="alert-list-header">
                <div className="alert-list-title">
                    <History size={17} />

                    <h2>{t("app.alertHistory.history")}</h2>
                </div>

                <span className="alert-list-count">{total}</span>
            </div>

            {alerts.length > 0 && pagination}

            {loading ? (
                <SkeletonList count={4} />
            ) : alerts.length === 0 ? (
                <div className="alert-list-empty">
                    <History size={24} />

                    <span>{t("app.alertHistory.thereAreNoAlertsInThe")}</span>
                </div>
            ) : (
                <div className="alert-list">
                    {alerts.map(alert => (
                        <AlertCard
                            key={alert.id}
                            alert={alert}
                            onReplay={onReplay}
                        />
                    ))}
                </div>
            )}

            {alerts.length > 0 && pagination}
        </div>
    );
}
