// src/app/(panel)/panel/alerts/page.tsx

"use client";

import { Pause, Play, Radio } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import AlertCard from "@/components/Alerts/AlertCard";
import HeaderToggle from "@/components/Panel/HeaderToggle";
import Pagination from "@/components/Panel/Pagination";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@/components/Panel/PanelSection";
import { SkeletonList } from "@/components/Panel/Skeleton";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";
import useAlerts from "@/hooks/useAlerts";

import type { Alert } from "@/shared/models/Alert";
import { MessageType } from "@/shared/socket/MessageType";

const ALERTS_PER_PAGE = 30;

function getAlertTimestamp(alert: Alert) {
    return alert.finished_at ?? alert.started_at ?? alert.created_at;
}

async function postAlertAction(alert: Alert, action: "cancel" | "replay") {
    const response = await fetch(`/api/alerts/${alert.id}/${action}`, { method: "POST" });

    return response.ok;
}

export default function AlertsPanel() {
    const socket = useSocket();

    const { alerts, loading, reload } = useAlerts();

    const [paused, setPaused] = useState(true);
    const [page, setPage] = useState(1);

    useEvent(MessageType.AlertSchedulerStatus, (event: { data?: { paused?: boolean }; paused?: boolean }) => {
        const status = event.data ?? event;

        if (typeof status?.paused === "boolean") {
            setPaused(status.paused);
        }
    });

    useEvent(MessageType.AlertsUpdated, () => {
        void reload();
    });

    useEffect(() => {
        if (socket.connected) {
            socket.send({ type: MessageType.AlertSchedulerGetStatus, data: {} });
        }
    }, [socket.connected, socket.send]);

    function togglePause() {
        socket.send({
            type: paused ? MessageType.AlertSchedulerResume : MessageType.AlertSchedulerPause,
            data: {}
        });
    }

    async function runAction(alert: Alert, action: "cancel" | "replay") {
        if (await postAlertAction(alert, action)) {
            await reload();
        }
    }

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
            title="Alertas"
            actions={
                <HeaderToggle
                    active={!paused}
                    activeLabel="Alertas activas"
                    inactiveLabel="Alertas pausadas"
                    activeIcon={Play}
                    inactiveIcon={Pause}
                    title={paused ? "Reanudar alertas" : "Pausar alertas"}
                    onToggle={togglePause}
                />
            }
        >
            <PanelSection
                title="Reproduciendo"
                description="Alerta que se está mostrando ahora en el overlay."
            >
                {loading ? (
                    <SkeletonList count={1} />
                ) : alerts.playing ? (
                    <AlertCard alert={alerts.playing} />
                ) : (
                    <p className="panel-empty">Ninguna alerta reproduciéndose.</p>
                )}
            </PanelSection>

            <PanelSection
                title="Actividad"
                description="Alertas pendientes y ya mostradas, de la más reciente a la más antigua."
                actions={<span className="panel-pill">{alerts.pending.length} pendientes</span>}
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
                    <p className="panel-empty">No hay actividad.</p>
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
