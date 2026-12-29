// src/components/Dashboard/ConnectionsOverview.tsx

import { AlertTriangle, Link2, Link2Off, Settings } from "lucide-react";
import { useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import { platformColorStyle } from "@wavyn/core/lib/chat/platforms";
import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import Skeleton from "@wavyn/core/components/ui/Skeleton";
import { t } from "@wavyn/core/i18n";
import { ConnectionIndicator, getConnectionState } from "@/components/StreamElements/PlatformConnectionStatus";
import ConnectionActions, {
    backendIndicator,
    EVENTS_LABELS,
    useConnectionActions
} from "@/components/StreamElements/ConnectionActions";
import StreamElementsConnectionModal from "@/components/StreamElements/StreamElementsConnectionModal";

import useSocket from "@/core/socket/useSocket";
import useApplicationStatus from "@/hooks/useApplicationStatus";

import type { ApplicationState } from "@/shared/models/ApplicationStatus";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";

const PLATFORMS: { platform: Platform; icon: SimpleIcon }[] = [
    { platform: Platform.Twitch, icon: siTwitch },
    { platform: Platform.Kick, icon: siKick },
    { platform: Platform.YouTube, icon: siYoutube }
];

const APPLICATION_STATES: Record<ApplicationState, string> = {
    get starting() {
        return t("app.connectionsOverview.starting");
    },
    get running() {
        return t("app.connectionsOverview.running");
    },
    get restarting() {
        return t("app.connectionsOverview.restarting");
    },
    get stopping() {
        return t("app.connectionsOverview.stopping");
    },
    get stopped() {
        return t("app.connectionsOverview.stopped");
    },
    get updating() {
        return t("app.connectionsOverview.updating");
    }
};

/**
 * Estado de la aplicación y de la conexión con StreamElements de cada
 * plataforma (cuenta, canal y realtime), con acceso a su configuración.
 */
export default function ConnectionsOverview() {
    const { connected: socketConnected } = useSocket();
    const { status, refresh } = useApplicationStatus();

    const [editing, setEditing] = useState<Platform | null>(null);
    const actions = useConnectionActions(refresh);

    const applicationState = status?.application.state;
    const online = socketConnected && status !== null;

    return (
        <>
            <div className="panel-grid panel-grid--4 dashboard-connections">
                <div className="panel-group connection-group">
                    <h3>
                        {t("app.connectionsOverview.application")}

                        {status && (
                            <ConnectionActions
                                target={t("app.connectionActions.allPlatforms")}
                                busy={actions.busyFor(null)}
                                disabled={actions.disabled}
                                onRun={action => actions.run(action, null)}
                            />
                        )}
                    </h3>

                    {status ? (
                        <>
                            <ConnectionIndicator
                                label={t("app.connectionsOverview.connection")}
                                state={online ? "online" : "offline"}
                                text={online ? t("app.connectionsOverview.connected") : t("app.connectionsOverview.offline")}
                            />

                            <ConnectionIndicator
                                label={t("app.connectionsOverview.status")}
                                state={applicationState === "running" ? "online" : "pending"}
                                text={applicationState ? APPLICATION_STATES[applicationState] : "—"}
                            />

                            {/* Conexión con la API de Wavyn (server-backend). */}
                            <ConnectionIndicator
                                label="API"
                                {...backendIndicator(status.backend)}
                            />

                            {status.backend?.state === "offline" && status.backend.error && (
                                <p
                                    className="dashboard-connection-error"
                                    title={status.backend.error}
                                >
                                    <AlertTriangle size={12} />
                                    <span>{status.backend.error}</span>
                                </p>
                            )}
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
                    const { account, realtime, events } = getConnectionState(platformStatus);
                    // El problema que se muestra debajo: la conexión que esté fallando.
                    const problem =
                        (realtime.state !== "online" && platformStatus?.realtime.error) ||
                        (events && events.state !== "online" ? platformStatus?.events?.error : null);
                    const canRefresh = Boolean(platformStatus?.configured || platformStatus?.widgetModeration?.connected);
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

                                {status && canRefresh && (
                                    <ConnectionActions
                                        target={label}
                                        busy={actions.busyFor(platform)}
                                        disabled={actions.disabled}
                                        onRun={action => actions.run(action, platform)}
                                    />
                                )}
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
                                            <strong>{user?.displayName ?? t("app.connectionsOverview.noAccount")}</strong>
                                            <small>
                                                {user
                                                    ? `@${user.login}`
                                                    : t("app.connectionsOverview.streamelementsNotConnected")}
                                            </small>
                                        </div>
                                    </div>

                                    <ConnectionIndicator
                                        label={t("app.connectionsOverview.account")}
                                        {...account}
                                    />

                                    <ConnectionIndicator
                                        label="Realtime"
                                        {...realtime}
                                    />

                                    {events && (
                                        <ConnectionIndicator
                                            label={EVENTS_LABELS[platform] ?? t("app.connectionsOverview.events")}
                                            {...events}
                                        />
                                    )}

                                    {problem && (
                                        <p
                                            className="dashboard-connection-error"
                                            title={problem}
                                        >
                                            <AlertTriangle size={12} />
                                            <span>{problem}</span>
                                        </p>
                                    )}

                                    <button
                                        type="button"
                                        className={`panel-button ${platformStatus?.connected ? "" : "panel-button--primary"}`}
                                        onClick={() => setEditing(platform)}
                                    >
                                        {/* Configurar: engranaje; conectar: enlace. */}
                                        {platformStatus?.connected ? <Settings size={14} /> : <Link2 size={14} />}
                                        {platformStatus?.connected
                                            ? t("app.connectionsOverview.setUp")
                                            : t("app.connectionsOverview.connect", { label })}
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
