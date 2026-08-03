// src/components/Dashboard/ApplicationStatus.tsx

"use client";

import useSocket from "@/core/socket/useSocket";

import useApplicationStatus from "@/hooks/useApplicationStatus";

export default function ApplicationStatus() {
    const socket = useSocket();

    const status = useApplicationStatus();

    return (
        <div className="application-status">
            <div
                className={`dashboard-connection ${
                    socket.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                }`}
            >
                <span className="dashboard-connection-dot" />
                Dashboard
            </div>

            <div
                className={`dashboard-connection ${
                    status?.twitch.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                }`}
            >
                <span className="dashboard-connection-dot" />
                Twitch
            </div>

            <div
                className={`dashboard-connection ${
                    status?.streamElements.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                }`}
            >
                <span className="dashboard-connection-dot" />
                StreamElements
            </div>

            <div
                className={`dashboard-connection ${
                    status?.streamElements.realtime.connected ? "dashboard-connection--online" : "dashboard-connection--offline"
                }`}
            >
                <span className="dashboard-connection-dot" />
                Realtime
            </div>

            {status?.twitch.connected ? (
                <button
                    type="button"
                    className="button button-danger"
                    onClick={() => {
                        void fetch("/api/twitch/disconnect", {
                            method: "POST"
                        }).then(() => location.reload());
                    }}
                >
                    Desconectar Twitch
                </button>
            ) : (
                <button
                    type="button"
                    className="button button-primary"
                    onClick={() => {
                        window.location.href = "/api/twitch/login";
                    }}
                >
                    Conectar Twitch
                </button>
            )}
        </div>
    );
}
