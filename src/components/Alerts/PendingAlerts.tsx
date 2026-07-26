// src/components/Alerts/PendingAlerts.tsx
import { Clock3 } from "lucide-react";

import { Alert } from "@/shared/models/Alert";

import AlertCard from "./AlertCard";

interface Props {
    alerts: Alert[];
}

export default function PendingAlerts({ alerts }: Readonly<Props>) {
    return (
        <div className="alert-pending">
            <div className="alert-list-header">
                <div className="alert-list-title">
                    <Clock3 size={17} />

                    <h2>Pendientes</h2>
                </div>

                <span className="alert-list-count">{alerts.length}</span>
            </div>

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
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
