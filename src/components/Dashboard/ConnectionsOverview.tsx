// src/components/Dashboard/ConnectionsOverview.tsx

"use client";

import { Link2, Link2Off } from "lucide-react";
import { useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import { platformColorStyle } from "@/components/Chat/platforms";
import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import Skeleton from "@/components/Panel/Skeleton";
import { ConnectionIndicator, getConnectionState } from "@/components/StreamElements/PlatformConnectionStatus";
import StreamElementsConnectionModal from "@/components/StreamElements/StreamElementsConnectionModal";

import useSocket from "@/core/socket/useSocket";
import useApplicationStatus from "@/hooks/useApplicationStatus";

import type { ApplicationState } from "@/shared/models/ApplicationStatus";
import { PLATFORM_LABELS, Platform } from "@/shared/platform/Platform";

const PLATFORMS: { platform: Platform; icon: SimpleIcon }[] = [
    { platform: Platform.Twitch, icon: siTwitch },
    { platform: Platform.Kick, icon: siKick },
    { platform: Platform.YouTube, icon: siYoutube }
];

const APPLICATION_STATES: Record<ApplicationState, string> = {
    starting: "Iniciando",
    running: "En ejecución",
    restarting: "Reiniciando",
    stopping: "Deteniéndose",
    stopped: "Detenida",
    updating: "Actualizando"
};

/**
 * Estado de la aplicación y de la conexión con StreamElements de cada
 * plataforma (cuenta, canal y realtime), con acceso a su configuración.
 */
export default function ConnectionsOverview() {
    const { connected: socketConnected } = useSocket();
    const { status } = useApplicationStatus();

    const [editing, setEditing] = useState<Platform | null>(null);

    const applicationState = status?.application.state;
    const online = socketConnected && status !== null;

    return (
        <>
            <div className="panel-grid panel-grid--4 dashboard-connections">
                <div className="panel-group connection-group">
                    <h3>Aplicación</h3>

                    {status ? (
                        <>
                            <ConnectionIndicator
                                label="Conexión"
                                state={online ? "online" : "offline"}
                                text={online ? "Conectada" : "Sin conexión"}
                            />

                            <ConnectionIndicator
                                label="Estado"
                                state={applicationState === "running" ? "online" : "pending"}
                                text={applicationState ? APPLICATION_STATES[applicationState] : "—"}
                            />
                        </>
                    ) : (
                        <>
                            <Skeleton height={34} />
                            <Skeleton height={34} />
                        </>
                    )}
                </div>

                {PLATFORMS.map(({ platform, icon }) => {
                    const platformStatus = status?.streamElements[platform];
                    const { account, realtime } = getConnectionState(platformStatus);
                    const user = platformStatus?.user;
                    const label = PLATFORM_LABELS[platform];

                    return (
                        <div
                            key={platform}
                            className="panel-group panel-group--platform connection-group"
                            style={platformColorStyle(`#${icon.hex}`)}
                        >
                            <h3>
                                <SimpleIconComponent
                                    icon={icon}
                                    size={16}
                                    color="currentColor"
                                />
                                {label}
                            </h3>

                            {status ? (
                                <>
                                    <div className="dashboard-connection-user">
                                        {user?.profileImageUrl ? (
                                            <img
                                                src={user.profileImageUrl}
                                                alt=""
                                            />
                                        ) : (
                                            <span className="dashboard-connection-user__placeholder">
                                                <Link2Off size={14} />
                                            </span>
                                        )}

                                        <div>
                                            <strong>{user?.displayName ?? "Sin cuenta"}</strong>
                                            <small>{user ? `@${user.login}` : "StreamElements sin conectar"}</small>
                                        </div>
                                    </div>

                                    <ConnectionIndicator
                                        label="Cuenta"
                                        {...account}
                                    />

                                    <ConnectionIndicator
                                        label="Realtime"
                                        {...realtime}
                                    />

                                    <button
                                        type="button"
                                        className={`panel-button ${platformStatus?.connected ? "" : "panel-button--primary"}`}
                                        onClick={() => setEditing(platform)}
                                    >
                                        {platformStatus?.connected ? <Link2 size={14} /> : <Link2Off size={14} />}
                                        {platformStatus?.connected ? "Configurar" : `Conectar ${label}`}
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Skeleton height={36} />
                                    <Skeleton height={34} />
                                    <Skeleton height={34} />
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            {PLATFORMS.map(({ platform }) => (
                <StreamElementsConnectionModal
                    key={platform}
                    platform={platform}
                    open={editing === platform}
                    onClose={() => setEditing(null)}
                />
            ))}
        </>
    );
}
