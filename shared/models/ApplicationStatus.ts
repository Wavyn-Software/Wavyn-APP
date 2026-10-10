// shared/models/ApplicationStatus.ts

import type { UserProfile } from "./UserProfile";

export type ApplicationState = "starting" | "running" | "restarting" | "stopping" | "stopped" | "updating";

export interface PlatformStatus {
    configured: boolean;
    connected: boolean;

    realtime: {
        connected: boolean;
        authenticated: boolean;
    };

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

export interface ApplicationStatus {
    application: {
        state: ApplicationState;
    };

    socket: {
        connected: boolean;
    };

    streamElements: {
        twitch: PlatformStatus;
        kick: PlatformStatus;
        youtube: PlatformStatus;
    };
}
