// src/components/StreamElements/PlatformConnectionStatus.tsx

"use client";

import { CHAT_PLATFORMS, platformColorStyle } from "@/components/Chat/platforms";
import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";

import useApplicationStatus from "@/hooks/useApplicationStatus";

import type { PlatformStatus } from "@/shared/models/ApplicationStatus";
import { Platform } from "@/shared/platform/Platform";

type IndicatorState = "online" | "pending" | "offline";

interface ConnectionState {
    account: { state: IndicatorState; text: string };
    realtime: { state: IndicatorState; text: string };
}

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

    return {
        account: status?.connected ? { state: "online", text: "Conectada" } : { state: "offline", text: "Sin conectar" },
        realtime: realtime?.connected
            ? realtime.authenticated
                ? { state: "online", text: "Activo" }
                : { state: "pending", text: "Autenticando" }
            : { state: "offline", text: "Inactivo" }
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
    compact = false
}: Readonly<{ label: string; state: IndicatorState; text: string; compact?: boolean }>) {
    return (
        <span
            className={`connection-indicator connection-indicator--${state} ${compact ? "connection-indicator--compact" : ""}`}
            title={`${label}: ${text}`}
        >
            <span className="status-dot" />
            <span className="connection-indicator__label">{label}</span>
            <span className="connection-indicator__text">{text}</span>
        </span>
    );
}

/**
 * Lista simple con una fila por plataforma: usuario conectado y estado de la
 * cuenta, del realtime y de la moderación. Se configuran desde el dashboard.
 */
export default function PlatformConnectionList() {
    const { status } = useApplicationStatus();

    return (
        <ul className="connection-list">
            {CHAT_PLATFORMS.map(({ key, icon, color }) => {
                const platformStatus = status?.streamElements[PLATFORM_BY_KEY[key]];
                const { account, realtime } = getConnectionState(platformStatus);
                const user = platformStatus?.user;
                // Cuenta OAuth de moderación (borrar, timeout, ban, responder…).
                const moderation = Boolean(platformStatus?.widgetModeration?.connected);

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

                        <span className="connection-list__user">{user ? user.displayName : "Sin cuenta"}</span>

                        <span className={`connection-list__status connection-indicator--${account.state}`}>
                            <span className="status-dot" />
                            {account.text}
                        </span>

                        <span className={`connection-list__status connection-indicator--${realtime.state}`}>
                            <span className="status-dot" />
                            Realtime {realtime.text.toLowerCase()}
                        </span>

                        <span className={`connection-list__status connection-indicator--${moderation ? "online" : "offline"}`}>
                            <span className="status-dot" />
                            {moderation ? "Moderación activa" : "Moderación sin conectar"}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}
