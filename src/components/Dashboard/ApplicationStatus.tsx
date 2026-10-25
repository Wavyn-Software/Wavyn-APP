// src/components/Dashboard/ApplicationStatus.tsx

"use client";

import type { PropsWithChildren } from "react";

import Skeleton from "@/components/Panel/Skeleton";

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
                {status ? (
                    "Aplicación"
                ) : (
                    <Skeleton
                        width={64}
                        height={10}
                    />
                )}
            </span>

            {status && children}
        </div>
    );
}
