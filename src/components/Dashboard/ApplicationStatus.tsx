// src/components/Dashboard/ApplicationStatus.tsx

"use client";

import type { PropsWithChildren } from "react";

import useSocket from "@/core/socket/useSocket";

import useApplicationStatus from "@/hooks/useApplicationStatus";

export default function ApplicationStatus({ children }: Readonly<PropsWithChildren>) {
    const socket = useSocket();

    const status = useApplicationStatus();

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

            {status.twitch.user && (
                <div className="application-status-user">
                    <img
                        className="application-status-avatar"
                        src={status.twitch.user.profileImageUrl}
                        alt={status.twitch.user.displayName}
                    />

                    <span>{status.twitch.user.displayName}</span>
                </div>
            )}

            {children && <div className="application-status-actions">{children}</div>}
        </div>
    );
}
