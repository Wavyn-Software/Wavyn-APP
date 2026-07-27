// src/app/(panel)/panel/alerts/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";

import {
    Check,
    ChevronFirst,
    ChevronLast,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Pause,
    Play,
    Radio,
    RotateCcw,
    Trash2
} from "lucide-react";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";
import useAlerts from "@/hooks/useAlerts";

import type { Alert } from "@/shared/models/Alert";
import { MessageType } from "@/shared/socket/MessageType";

interface AlertSchedulerStatus {
    paused: boolean;
}

function getAlertIcon(type: string) {
    const icons: Record<string, string> = {
        follow: "❤️",
        subscribe: "⭐",
        "subscribe-prime": "👑",
        "subscribe-gifted": "🎁",
        raid: "👥",
        donation: "💶",
        cheer: "💎"
    };

    return icons[type] ?? "✨";
}

function getAlertLabel(type: string) {
    const labels: Record<string, string> = {
        follow: "Follow",
        subscribe: "Suscripción",
        "subscribe-prime": "Prime",
        "subscribe-gifted": "Suscripciones regaladas",
        raid: "Raid",
        donation: "Donación",
        cheer: "Bits"
    };

    return labels[type] ?? type;
}

function getAlertDescription(alert: Alert) {
    const payload = (alert.payload ?? {}) as Record<string, unknown>;

    switch (alert.type) {
        case "subscribe":
            return `Tier ${String(payload.tier ?? "1")}`;

        case "subscribe-prime":
            return "Prime";

        case "subscribe-gifted": {
            const count = Number(payload.count ?? 0);

            return `${count} suscripci${count === 1 ? "ón" : "ones"}`;
        }

        case "raid":
            return `${Number(payload.viewers ?? 0)} espectadores`;

        case "donation":
            return String(payload.amount ?? "");

        case "cheer":
            return `${Number(payload.bits ?? 0)} bits`;

        default:
            return "";
    }
}

const ALERTS_PER_PAGE = 30;

function getAlertTimestamp(alert: Alert) {
    return alert.finished_at ?? alert.started_at ?? alert.created_at;
}

function formatAlertDate(timestamp: number | null) {
    if (!timestamp) {
        return "";
    }

    return new Intl.DateTimeFormat("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    }).format(new Date(timestamp));
}

export default function AlertsPanel() {
    const socket = useSocket();

    const { alerts, reload } = useAlerts();

    const [paused, setPaused] = useState(true);

    const [page, setPage] = useState(1);
    const [pageInput, setPageInput] = useState("1");

    useEvent(MessageType.AlertSchedulerStatus, (event: any) => {
        const status = event.data ?? event;

        if (typeof status?.paused !== "boolean") {
            return;
        }

        setPaused(status.paused);
    });

    useEvent(MessageType.AlertsUpdated, () => {
        void reload();
    });

    useEffect(() => {
        if (!socket.connected) {
            return;
        }

        socket.send({
            type: MessageType.AlertSchedulerGetStatus,
            data: {}
        });
    }, [socket.connected, socket.send]);

    useEffect(() => {
        setPageInput(String(page));
    }, [page]);

    function togglePause() {
        socket.send({
            type: paused ? MessageType.AlertSchedulerResume : MessageType.AlertSchedulerPause,

            data: {}
        });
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

    async function replayAlert(alert: Alert) {
        const response = await fetch(`/api/alerts/${alert.id}/replay`, {
            method: "POST"
        });

        if (!response.ok) {
            return;
        }

        await reload();
    }

    /*
     * Pendientes primero y después historial.
     *
     * Ambas colecciones se muestran como una única
     * lista de actividad.
     */
    const activity = useMemo(
        () =>
            [
                ...alerts.pending.map(alert => ({
                    alert,
                    status: "pending" as const
                })),

                ...alerts.history.items.map(alert => ({
                    alert,
                    status: "shown" as const
                }))
            ].sort((a, b) => getAlertTimestamp(b.alert) - getAlertTimestamp(a.alert)),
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

    function goToPage(value: string) {
        const requestedPage = Number.parseInt(value, 10);

        if (Number.isNaN(requestedPage)) {
            setPageInput(String(page));

            return;
        }

        const nextPage = Math.min(totalPages, Math.max(1, requestedPage));

        setPage(nextPage);
        setPageInput(String(nextPage));
    }

    function renderPagination() {
        if (activity.length <= ALERTS_PER_PAGE) {
            return null;
        }

        return (
            <div className="obs-alert-panel__pagination">
                <button
                    type="button"
                    disabled={page === 1}
                    title="Primera página"
                    aria-label="Primera página"
                    onClick={() => setPage(1)}
                >
                    <ChevronFirst size={14} />
                </button>

                <button
                    type="button"
                    disabled={page === 1}
                    title="Página anterior"
                    aria-label="Página anterior"
                    onClick={() => setPage(current => Math.max(1, current - 1))}
                >
                    <ChevronLeft size={14} />
                </button>

                <div className="obs-alert-panel__pagination-page">
                    <input
                        type="number"
                        min={1}
                        max={totalPages}
                        value={pageInput}
                        aria-label="Número de página"
                        onChange={event => setPageInput(event.target.value)}
                        onBlur={() => goToPage(pageInput)}
                        onKeyDown={event => {
                            if (event.key === "Enter") {
                                goToPage(pageInput);

                                event.currentTarget.blur();
                            }
                        }}
                    />

                    <span>de {totalPages}</span>
                </div>

                <button
                    type="button"
                    disabled={page === totalPages}
                    title="Página siguiente"
                    aria-label="Página siguiente"
                    onClick={() => setPage(current => Math.min(totalPages, current + 1))}
                >
                    <ChevronRight size={14} />
                </button>

                <button
                    type="button"
                    disabled={page === totalPages}
                    title="Última página"
                    aria-label="Última página"
                    onClick={() => setPage(totalPages)}
                >
                    <ChevronLast size={14} />
                </button>
            </div>
        );
    }

    return (
        <main className="obs-alert-panel">
            <header className="obs-alert-panel__header">
                <div className="obs-alert-panel__title">
                    <Radio size={17} />

                    <span>Alertas</span>
                </div>

                <div className="obs-alert-panel__controls">
                    <span
                        className={
                            paused
                                ? "obs-alert-panel__status obs-alert-panel__status--paused"
                                : "obs-alert-panel__status obs-alert-panel__status--active"
                        }
                    >
                        <span />

                        {paused ? "Pausadas" : "Activas"}
                    </span>

                    <button
                        type="button"
                        className="obs-alert-panel__toggle"
                        title={paused ? "Reanudar alertas" : "Pausar alertas"}
                        onClick={togglePause}
                    >
                        {paused ? <Play size={15} /> : <Pause size={15} />}
                    </button>
                </div>
            </header>

            <section className="obs-alert-panel__playing">
                <span className="obs-alert-panel__section-title">Reproduciendo</span>

                {alerts.playing ? (
                    <div className="obs-alert-panel__playing-card">
                        <div className="obs-alert-panel__icon">{getAlertIcon(alerts.playing.type)}</div>

                        <div className="obs-alert-panel__info">
                            <strong>{String((alerts.playing.payload as Record<string, unknown>)?.user ?? "Sistema")}</strong>

                            <span>
                                {getAlertLabel(alerts.playing.type)}

                                {getAlertDescription(alerts.playing) && (
                                    <>
                                        {" · "}
                                        {getAlertDescription(alerts.playing)}
                                    </>
                                )}
                            </span>

                            <time
                                className="obs-alert-panel__date"
                                dateTime={new Date(getAlertTimestamp(alerts.playing)).toISOString()}
                            >
                                {formatAlertDate(getAlertTimestamp(alerts.playing))}
                            </time>
                        </div>

                        <span className="obs-alert-panel__live">
                            <span />
                            REPRODUCIENDO
                        </span>
                    </div>
                ) : (
                    <div className="obs-alert-panel__empty">Ninguna alerta reproduciéndose</div>
                )}
            </section>

            <section className="obs-alert-panel__activity">
                <div className="obs-alert-panel__activity-header">
                    <span className="obs-alert-panel__section-title">Actividad</span>

                    <span className="obs-alert-panel__count">{alerts.pending.length} pendientes</span>
                </div>

                {renderPagination()}

                {activity.length === 0 ? (
                    <div className="obs-alert-panel__empty">No hay actividad</div>
                ) : (
                    <div className="obs-alert-panel__list">
                        {paginatedActivity.map(({ alert, status }) => {
                            const payload = (alert.payload ?? {}) as Record<string, unknown>;

                            return (
                                <div
                                    key={`${status}-${alert.id}`}
                                    className={`obs-alert-panel__item obs-alert-panel__item--${status}`}
                                >
                                    <div className="obs-alert-panel__item-status">
                                        {status === "pending" ? <Clock3 size={14} /> : <Check size={14} />}
                                    </div>

                                    <div className="obs-alert-panel__icon">{getAlertIcon(alert.type)}</div>

                                    <div className="obs-alert-panel__info">
                                        <strong>{String(payload.user ?? "Sistema")}</strong>

                                        <span>
                                            {getAlertLabel(alert.type)}

                                            {getAlertDescription(alert) && (
                                                <>
                                                    {" · "}
                                                    {getAlertDescription(alert)}
                                                </>
                                            )}
                                        </span>

                                        <time
                                            className="obs-alert-panel__date"
                                            dateTime={new Date(getAlertTimestamp(alert)).toISOString()}
                                        >
                                            {formatAlertDate(getAlertTimestamp(alert))}
                                        </time>
                                    </div>

                                    <span className="obs-alert-panel__item-label">
                                        {status === "pending" ? "Pendiente" : "Mostrada"}
                                    </span>

                                    <div className="obs-alert-panel__item-actions">
                                        {status === "pending" ? (
                                            <button
                                                type="button"
                                                className="obs-alert-panel__action obs-alert-panel__action--remove"
                                                title="Quitar de la cola"
                                                aria-label="Quitar de la cola"
                                                onClick={() => cancelAlert(alert)}
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="obs-alert-panel__action obs-alert-panel__action--requeue"
                                                title="Volver a añadir a la cola"
                                                aria-label="Volver a añadir a la cola"
                                                onClick={() => replayAlert(alert)}
                                            >
                                                <RotateCcw size={13} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* {renderPagination()} */}
            </section>
        </main>
    );
}
