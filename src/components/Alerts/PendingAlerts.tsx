// src/components/Alerts/PendingAlerts.tsx

import { Clock3, Pause, Play } from "lucide-react";

import type { Alert } from "@/shared/models/Alert";

import AlertCard from "./AlertCard";

interface Props {
    alerts: Alert[];

    paused: boolean;
    overlayConnected: boolean | null;

    onTogglePause(): void;

    onCancel(alert: Alert): void;
}

export default function PendingAlerts({ alerts, paused, overlayConnected, onTogglePause, onCancel }: Readonly<Props>) {
    return (
        <div className="alert-pending">
            <div className="alert-list-header">
                <div className="alert-list-title">
                    <Clock3 size={17} />

                    <h2>Pendientes</h2>
                </div>

                <div className="alert-list-header-actions">
                    <span className="alert-list-count">{alerts.length}</span>

                    <button
                        type="button"
                        className={`alert-queue-toggle ${paused ? "alert-queue-toggle--paused" : "alert-queue-toggle--active"}`}
                        title={paused ? "Activar alertas" : "Pausar alertas"}
                        aria-label={paused ? "Activar alertas" : "Pausar alertas"}
                        aria-pressed={!paused}
                        onClick={onTogglePause}
                    >
                        {paused ? (
                            <>
                                <Play size={13} />
                                Activar
                            </>
                        ) : (
                            <>
                                <Pause size={13} />
                                Pausar
                            </>
                        )}
                    </button>
                </div>
            </div>

            {overlayConnected === false && alerts.length > 0 && (
                <div className="alert-pending-overlay-status" role="status">
                    El overlay estÃ¡ desconectado. Las alertas esperarÃ¡n hasta que abras la fuente /alerts.
                </div>
            )}

            {alerts.length === 0 ? (
                <div className="alert-list-empty">
                    <Clock3 size={24} />

                    <span>No hay alertas pendientes.</span>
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
