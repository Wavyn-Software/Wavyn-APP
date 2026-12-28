// src/components/StreamElements/PlatformConnectionStatus.tsx

import { formatDate } from "@wavyn/core/i18n";
import { AlertTriangle, Server } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import ConnectionActions, {
    backendIndicator,
    EVENTS_LABELS,
    useConnectionActions
} from "@/components/StreamElements/ConnectionActions";
import useSocket from "@/core/socket/useSocket";
import { CHAT_PLATFORMS, platformColorStyle } from "@wavyn/core/lib/chat/platforms";
import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import type { PlatformStatus, ServiceHealth } from "@/shared/models/ApplicationStatus";
import { Platform } from "@wavyn/core/shared/Platform";

export type IndicatorState = "online" | "pending" | "offline";

interface IndicatorValue {
    state: IndicatorState;
    text: string;
    /** Detalle (error, último mensaje...) para el title. */
    detail?: string;
}

interface ConnectionState {
    account: IndicatorValue;
    realtime: IndicatorValue;
    /** EventSub de Twitch / webhooks de Kick. null si la plataforma no tiene (YouTube) o no hay cuenta conectada. */
    events: IndicatorValue | null;
}

const formatTime = (time: number | string) =>
    formatDate(new Date(time), { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** "Último mensaje: 18:42:10 · Reintento a las 18:43:00 · <error>". */
function healthDetail({
    error,
    lastMessageAt,
    retryAt
}: {
    error?: string | null;
    lastMessageAt?: number | null;
    retryAt?: number | null;
}) {
    const parts: string[] = [];

    if (error) parts.push(error);
    if (retryAt) parts.push(t("app.platformConnectionStatus.retryingAt", { time: formatTime(retryAt) }));
    if (lastMessageAt) parts.push(t("app.platformConnectionStatus.lastMessage", { time: formatTime(lastMessageAt) }));

    return parts.length ? parts.join(" · ") : undefined;
}

const HEALTH_STATES: Record<ServiceHealth["state"], IndicatorState> = {
    online: "online",
    connecting: "pending",
    error: "offline",
    disabled: "offline"
};

const PLATFORM_BY_KEY = {
    Twitch: Platform.Twitch,
    Kick: Platform.Kick,
    YouTube: Platform.YouTube
} as const;

/**
 * Estado de la cuenta (StreamElements) y del realtime de una plataforma.
 */
export function getConnectionState(status: PlatformStatus | null | undefined): ConnectionState {
    const realtime = status?.realtime;
    const events = status?.events;

    let realtimeValue: IndicatorValue;

    if (realtime?.authenticated) realtimeValue = { state: "online", text: t("app.platformConnectionStatus.active") };
    else if (realtime?.connected) realtimeValue = { state: "pending", text: t("app.platformConnectionStatus.authenticating") };
    else if (realtime?.reconnecting) realtimeValue = { state: "pending", text: t("app.connectionActions.reconnecting") };
    else if (realtime?.error) realtimeValue = { state: "offline", text: "Error" };
    else realtimeValue = { state: "offline", text: t("app.platformConnectionStatus.inactive") };

    if (realtime) realtimeValue.detail = healthDetail(realtime);

    return {
        account: status?.connected
            ? { state: "online", text: t("app.connectionsOverview.connected") }
            : { state: "offline", text: t("app.platformConnectionStatus.notConnected") },
        realtime: realtimeValue,
        events:
            events && events.state !== "disabled"
                ? { state: HEALTH_STATES[events.state], text: events.text, detail: healthDetail(events) }
                : null
    };
}

/**
 * Punto de estado con su etiqueta y valor, p. ej. "● Realtime  Activo".
 * En modo compacto, más pequeño y con el valor junto a la etiqueta.
 */
export function ConnectionIndicator({
    label,
    state,
    text,
    detail,
    compact = false
}: Readonly<{ label: string; state: IndicatorState; text: string; detail?: string; compact?: boolean }>) {
    return (
        <span
            className={`connection-indicator connection-indicator--${state} ${compact ? "connection-indicator--compact" : ""}`}
            title={detail ? `${label}: ${text}\n${detail}` : `${label}: ${text}`}
        >
            <span className="status-dot" />
            <span className="connection-indicator__label">{label}</span>
            <span className="connection-indicator__text">{text}</span>
        </span>
    );
}

function StatusChip({ state, text, detail }: Readonly<{ state: IndicatorState; text: string; detail?: string }>) {
    return (
        <span
            className={`connection-list__status connection-indicator--${state}`}
            title={detail ? `${text}\n${detail}` : text}
        >
            <span className="status-dot" />
            {text}
        </span>
    );
}

/**
 * Conexiones en los paneles de chat, con lo mismo que el dashboard: la aplicación y su API, y por plataforma la cuenta,
 * el realtime, los eventos (EventSub de Twitch, webhooks de Kick) y la moderación, lo que esté fallando y los botones de
 * actualizar el estado y reconectar.
 */
export default function PlatformConnectionList() {
    const { status, refresh } = useApplicationStatus();
    const { connected: socketConnected } = useSocket();
    const actions = useConnectionActions(refresh);

    const backend = backendIndicator(status?.backend);
    const backendProblem = status?.backend?.state === "offline" ? status.backend.error : null;

    return (
        <ul className="connection-list">
            {/* Aplicación: conexión del panel con Wavyn y de Wavyn con su API */}
            <li>
                <span
                    className="connection-list__icon connection-list__icon--app"
                    title="Wavyn - APP"
                >
                    <Server size={16} />
                </span>

                <span className="connection-list__user">Wavyn - APP</span>

                <StatusChip
                    state={socketConnected && status ? "online" : "offline"}
                    text={
                        socketConnected && status ? t("app.connectionsOverview.connected") : t("app.connectionsOverview.offline")
                    }
                />

                <StatusChip
                    state={backend.state}
                    text={`API ${backend.text.toLowerCase()}`}
                    detail={backend.detail}
                />

                <span />
                <span />

                <ConnectionActions
                    target={t("app.connectionActions.allPlatforms")}
                    busy={actions.busyFor(null)}
                    disabled={actions.disabled}
                    onRun={action => actions.run(action, null)}
                />

                {backendProblem && <ConnectionProblem text={backendProblem} />}
            </li>

            {CHAT_PLATFORMS.map(({ key, icon, color }) => {
                const platform = PLATFORM_BY_KEY[key];
                const platformStatus = status?.streamElements[platform];
                const { account, realtime, events } = getConnectionState(platformStatus);
                const user = platformStatus?.user;
                // Cuenta OAuth de moderación (borrar, timeout, ban, responder…).
                const moderation = Boolean(platformStatus?.widgetModeration?.connected);
                const canRefresh = Boolean(platformStatus?.configured || platformStatus?.widgetModeration?.connected);

                // Lo que está fallando, como en el dashboard.
                const problem =
                    (realtime.state !== "online" && platformStatus?.realtime.error) ||
                    (events && events.state !== "online" ? platformStatus?.events?.error : null);

                return (
                    <li
                        key={key}
                        style={platformColorStyle(color)}
                    >
                        <span
                            className="connection-list__icon"
                            title={key}
                        >
                            <SimpleIconComponent
                                icon={icon}
                                size={16}
                                color="currentColor"
                            />
                        </span>

                        <span className="connection-list__user">
                            {user ? user.displayName : t("app.connectionsOverview.noAccount")}
                        </span>

                        <StatusChip {...account} />

                        <StatusChip
                            state={realtime.state}
                            text={`Realtime ${realtime.text.toLowerCase()}`}
                            detail={realtime.detail}
                        />

                        {events ? (
                            <StatusChip
                                state={events.state}
                                text={`${EVENTS_LABELS[platform] ?? t("app.connectionsOverview.events")}: ${events.text.toLowerCase()}`}
                                detail={events.detail}
                            />
                        ) : (
                            <span />
                        )}

                        <StatusChip
                            state={moderation ? "online" : "offline"}
                            text={
                                moderation
                                    ? t("app.platformConnectionStatus.moderationOn")
                                    : t("app.platformConnectionStatus.moderationNotConnected")
                            }
                        />

                        {canRefresh ? (
                            <ConnectionActions
                                target={key}
                                busy={actions.busyFor(platform)}
                                disabled={actions.disabled}
                                onRun={action => actions.run(action, platform)}
                            />
                        ) : (
                            <span />
                        )}

                        {problem && <ConnectionProblem text={problem} />}
                    </li>
                );
            })}
        </ul>
    );
}

/** Qué está fallando, en una línea debajo de la fila (como en el dashboard). */
function ConnectionProblem({ text }: Readonly<{ text: string }>) {
    return (
        <p
            className="dashboard-connection-error connection-list__problem"
            title={text}
        >
            <AlertTriangle size={12} />
            <span>{text}</span>
        </p>
    );
}
