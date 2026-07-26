// src/components/Alerts/AlertCard.tsx

import { Alert } from "@/shared/models/Alert";

interface Props {
    alert: Alert;
}

export default function AlertCard({ alert }: Readonly<Props>) {
    return (
        <div className="alert-card">
            <strong>{alert.type}</strong>

            <br />

            <small>{alert.provider}</small>

            <pre>
                {JSON.stringify(
                    alert.payload,

                    null,

                    2
                )}
            </pre>
        </div>
    );
}
