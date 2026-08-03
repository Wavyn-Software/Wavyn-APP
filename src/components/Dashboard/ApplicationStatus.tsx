// src/components/Dashboard/ApplicationStatus.tsx

"use client";

import type { PropsWithChildren } from "react";

import useSocket from "@/core/socket/useSocket";

import useApplicationStatus from "@/hooks/useApplicationStatus";

export default function ApplicationStatus({ children }: Readonly<PropsWithChildren>) {
    const socket = useSocket();

    const { status } = useApplicationStatus();

    if (!status) {
        return (
            <div className="application-status">
                <div className="dashboard-connection dashboard-connection--offline">
                    <span className="dashboard-connection-dot" />
                    Cargando...
                </div>
            </div>
        );
    }

    return (
        <div className="application-status">
            <div className="application-status-list">
                <div
                    className={`dashboard-connection ${
                        socket.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                    }`}
                >
                    <span className="dashboard-connection-dot" />
                    Dashboard
                </div>

                {/* <div
                    className={`dashboard-connection ${
                        status.twitch.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                    }`}
                >
                    <span className="dashboard-connection-dot" />
                    Twitch
                </div> */}

                <div
                    className={`dashboard-connection ${
                        status.streamElements.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                    }`}
                >
                    <span className="dashboard-connection-dot" />
                    StreamElements
                </div>

                <div
                    className={`dashboard-connection ${
                        status.streamElements.realtime.connected
                            ? "dashboard-connection--online"
                            : "dashboard-connection--offline"
                    }`}
                >
                    <span className="dashboard-connection-dot" />
                    Realtime
                </div>
            </div>

            {status.streamElements.user && (
                <div className="application-status-user">
                    <img
                        className="application-status-avatar"
                        src={status.streamElements.user.profileImageUrl}
                        alt={status.streamElements.user.displayName}
                        width={32}
                        height={32}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                    />

                    <div className="application-status-user-info">
                        <strong>{status.streamElements.user.displayName}</strong>

                        <span>@{status.streamElements.user.login}</span>
                    </div>
                </div>
            )}

            {children && <div className="application-status-actions">{children}</div>}
        </div>
    );
}
