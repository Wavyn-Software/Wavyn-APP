// src/components/StreamElements/ConnectionActions.tsx

import { formatDate } from "@wavyn/core/i18n";
import { PlugZap, RefreshCw } from "lucide-react";
import { useState } from "react";

import { t } from "@wavyn/core/i18n";
import useSocket from "@/core/socket/useSocket";
import { useToast } from "@wavyn/core/toast/ToastContext";
import { apiRequest } from "@wavyn/core/lib/api";

import type { BackendStatus } from "@/shared/models/ApplicationStatus";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";

export type ConnectionAction = "check" | "reconnect";

const ACTION_LABELS: Record<ConnectionAction, { done: string; error: string }> = {
    check: {
        get done() {
            return t("app.connectionActions.statusUpdated");
        },
        get error() {
            return t("app.connectionActions.couldntUpdateTheStatus");
        }
    },
    reconnect: {
        get done() {
            return t("app.connectionActions.reconnecting");
        },
        get error() {
            return t("app.connectionActions.couldntReconnect");
        }
    }
};

/** De dónde llegan los eventos de la cuenta conectada en Wavyn (canjes, avisos del chat...). */
export const EVENTS_LABELS: Partial<Record<Platform, string>> = {
    [Platform.Twitch]: "EventSub",
    [Platform.Kick]: "Webhooks"
};

const formatTime = (time: number | string) =>
    formatDate(new Date(time), { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Estado de la API de Wavyn (server-backend), con la latencia y la última comprobación en el detalle. */
export function backendIndicator(backend: BackendStatus | undefined): {
    state: "online" | "pending" | "offline";
    text: string;
    detail?: string;
} {
    const checked = backend?.checkedAt
        ? t("app.connectionActions.lastCheck", { time: formatTime(backend.checkedAt) })
        : undefined;

    if (!backend || backend.state === "checking") {
        return { state: "pending", text: t("app.connectionActions.checking") };
    }

    if (backend.state === "offline") {
        return { state: "offline", text: t("app.connectionsOverview.offline"), detail: checked };
    }

    return {
        state: "online",
        text: t("app.connectionsOverview.connected"),
        detail: [
            backend.latencyMs === null ? null : t("app.connectionActions.latencyMs", { latencyMs: backend.latencyMs }),
            checked
        ]
            .filter(Boolean)
            .join(" · ")
    };
}

/**
 * Actualizar el estado (comprueba sin cortar nada) y reconectar (corta y vuelve a conectar) una plataforma o, sin
 * plataforma, todas. Lo usan el dashboard y la sección de conexiones de los paneles de chat.
 *
 * @param refresh Pide el estado de la aplicación al terminar (useApplicationStatus).
 */
export function useConnectionActions(refresh: () => void) {
    const { connected } = useSocket();
    const toast = useToast();

    /** Acción en curso: de una plataforma o, sin plataforma, de todas. */
    const [running, setRunning] = useState<{ action: ConnectionAction; platform: Platform | null } | null>(null);

    async function run(action: ConnectionAction, platform: Platform | null) {
        const target = platform ? PLATFORM_LABELS[platform] : t("app.connectionActions.allPlatforms");
        const labels = ACTION_LABELS[action];

        setRunning({ action, platform });

        try {
            await apiRequest(`/api/platforms/${action}`, {
                method: "POST",
                body: platform ? { platform } : {},
                fallbackError: `${labels.error}.`
            });

            // El estado nuevo llega solo por el socket; se pide también por si este panel se había quedado atrás.
            refresh();

            toast.info({ title: action === "check" ? `${labels.done}: ${target}` : `${labels.done} ${target}...` });
        } catch (error) {
            toast.error({ title: `${labels.error} (${target})`, message: error instanceof Error ? error.message : undefined });
        } finally {
            setRunning(null);
        }
    }

    return {
        run: (action: ConnectionAction, platform: Platform | null) => void run(action, platform),
        busyFor: (platform: Platform | null) => (running?.platform === platform ? running.action : null),
        disabled: running !== null || !connected
    };
}

/**
 * Botones de actualizar el estado y reconectar. `busy` es la acción en curso de ese destino.
 */
export default function ConnectionActions({
    target,
    busy,
    disabled,
    onRun
}: Readonly<{ target: string; busy: ConnectionAction | null; disabled: boolean; onRun(action: ConnectionAction): void }>) {
    return (
        <span className="dashboard-connection-actions">
            <button
                type="button"
                className="dashboard-connection-action"
                title={t("app.connectionActions.updateTheStatusOfChecksThe", { target })}
                aria-label={t("app.connectionActions.updateTheStatusOf", { target })}
                disabled={disabled}
                onClick={() => onRun("check")}
            >
                <RefreshCw
                    size={14}
                    className={busy === "check" ? "dashboard-connection-action__spinning" : undefined}
                />
            </button>

            <button
                type="button"
                className="dashboard-connection-action"
                title={t("app.connectionActions.reconnectDisconnectsAndConnectsAgain", { target })}
                aria-label={t("app.connectionActions.reconnect", { target })}
                disabled={disabled}
                onClick={() => onRun("reconnect")}
            >
                <PlugZap
                    size={14}
                    className={busy === "reconnect" ? "dashboard-connection-action__pulsing" : undefined}
                />
            </button>
        </span>
    );
}
