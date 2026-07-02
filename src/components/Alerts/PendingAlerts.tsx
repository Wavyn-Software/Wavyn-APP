import { Alert } from "@/shared/models/Alert";

import AlertCard from "./AlertCard";

interface Props {
    alerts: Alert[];
}

export default function PendingAlerts({ alerts }: Readonly<Props>) {
    return (
        <>
            <h2>Pendientes</h2>

            {alerts.map(alert => (
                <AlertCard
                    key={alert.id}

                    alert={alert}
                />
            ))}
        </>
    );
}
