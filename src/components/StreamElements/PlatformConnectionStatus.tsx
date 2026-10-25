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
 * Estado de la cuenta y del realtime de cada plataforma, en columnas.
 */
export default function PlatformConnectionGrid() {
    const { status } = useApplicationStatus();

    return (
        <div className="panel-grid panel-grid--3">
            {CHAT_PLATFORMS.map(({ key, icon, color }) => {
                const { account, realtime } = getConnectionState(status?.streamElements[PLATFORM_BY_KEY[key]]);

                return (
                    <div
                        key={key}
                        className="panel-group panel-group--platform connection-group"
                        style={platformColorStyle(color)}
                    >
                        <h3>
                            <SimpleIconComponent
                                icon={icon}
                                size={16}
                                color="currentColor"
                            />
                            {key}
                        </h3>

                        <ConnectionIndicator
                            label="Cuenta"
                            {...account}
                        />

                        <ConnectionIndicator
                            label="Realtime"
                            {...realtime}
                        />
                    </div>
                );
            })}
        </div>
    );
}
