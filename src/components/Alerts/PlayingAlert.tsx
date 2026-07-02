import { Alert } from "@/shared/models/Alert";

import AlertCard from "./AlertCard";

interface Props {
    alert: Alert | null;
}

export default function PlayingAlert({ alert }: Readonly<Props>) {
    return (
        <>
            <h2>Reproduciéndose</h2>

            {alert ? <AlertCard alert={alert} /> : <p>No hay ninguna alerta reproduciéndose.</p>}
        </>
    );
}
