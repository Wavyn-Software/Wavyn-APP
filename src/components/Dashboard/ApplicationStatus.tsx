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

    const platforms = [
        {
            name: "Twitch",
            status: status.streamElements.twitch
        },
        {
            name: "Kick",
            status: status.streamElements.kick
        },
        {
            name: "YouTube",
            status: status.streamElements.youtube
        }
    ];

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

                {platforms.map(platform => (
                    <div
                        key={platform.name}
                        className="application-platform-status"
                    >
                        <div
                            className={`dashboard-connection ${
                                platform.status.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                            }`}
                        >
                            <span className="dashboard-connection-dot" />

                            {platform.name}
                        </div>

                        <div className="application-platform-realtime">
                            <span
                                className={`application-platform-realtime-dot ${
                                    platform.status.realtime.connected
                                        ? "application-platform-realtime-dot--online"
                                        : "application-platform-realtime-dot--offline"
                                }`}
                            />

                            <span>Realtime</span>
                        </div>
                    </div>
                ))}
            </div>

            {children && <div className="application-status-actions">{children}</div>}
        </div>
    );
}
