// src/components/Dashboard/ApplicationStatus.tsx

"use client";

import type { PropsWithChildren } from "react";

import useSocket from "@/core/socket/useSocket";

import useApplicationStatus from "@/hooks/useApplicationStatus";

/**
 * Estado de la conexión con la aplicación y botones de cada plataforma.
 */
export default function ApplicationStatus({ children }: Readonly<PropsWithChildren>) {
    const { connected } = useSocket();

    const { status } = useApplicationStatus();

    const online = connected && status !== null;

    return (
        <div className="connection-status">
            <span
                className={`connection-status__app ${online ? "connection-status__app--online" : ""}`}
                title={online ? "Conectado con la aplicación" : "Sin conexión con la aplicación"}
            >
                <span className="status-dot" />
                {status ? "Aplicación" : "Cargando..."}
            </span>

            {status && children}
        </div>
    );
}
