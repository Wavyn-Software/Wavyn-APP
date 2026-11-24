// shared/models/ApplicationStatus.ts

import type { UserProfile } from "./UserProfile";

export type ApplicationState = "starting" | "running" | "restarting" | "stopping" | "stopped" | "updating";

/** online: funciona; connecting: conectando o reconectando sola; error: no funciona (reintentando); disabled: sin cuenta. */
export type ServiceHealthState = "online" | "connecting" | "error" | "disabled";

/**
 * Estado de una conexión que recibe eventos (EventSub de Twitch, webhooks de Kick): se reconectan solas si se caen, y
 * desde el dashboard se pueden reconectar a mano.
 */
export interface ServiceHealth {
    state: ServiceHealthState;

    /** "Recibiendo eventos", "Reconectando...", "El backend no responde"... */
    text: string;

    /** Detalle del último error. */
    error?: string | null;

    /** Último mensaje recibido (eventos o keepalive): si deja de llegar, se reconecta. */
    lastMessageAt?: number | null;

    /** Próximo reintento automático. */
    retryAt?: number | null;
}

export interface PlatformStatus {
    configured: boolean;
    connected: boolean;

    realtime: {
        connected: boolean;
        authenticated: boolean;
        /** Se ha perdido la conexión y se está volviendo a conectar sola. */
        reconnecting?: boolean;
        error?: string | null;
        lastMessageAt?: number | null;
        retryAt?: number | null;
    };

    /** Eventos de la cuenta conectada en Wavyn: EventSub de Twitch, webhooks de Kick. null en YouTube. */
    events?: ServiceHealth | null;

    user: UserProfile | null;
    channel: string | null;

    widgetModeration: {
        connected: boolean;
        url?: string | null;
        clientId?: string | null;
        accessToken?: string | null;
        refreshToken?: string | null;
        expiresAt?: number | null;
    } | null;
}

/** Conexión entre Wavyn y su API (server-backend). */
export interface BackendStatus {
    /** checking: todavía no se ha comprobado. */
    state: "checking" | "online" | "offline";
    /** Tiempo de respuesta de la última comprobación correcta. */
    latencyMs: number | null;
    checkedAt: number | null;
    /** Mensaje para el usuario cuando no responde. */
    error: string | null;
}

export interface ApplicationStatus {
    application: {
        state: ApplicationState;
    };

    /** API de Wavyn (server-backend). */
    backend?: BackendStatus;

    socket: {
        connected: boolean;
    };

    streamElements: {
        twitch: PlatformStatus;
        kick: PlatformStatus;
        youtube: PlatformStatus;
    };
}
