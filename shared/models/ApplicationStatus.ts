// shared/models/ApplicationStatus.ts

import type { UserProfile } from "./UserProfile";

export type ApplicationState = "starting" | "running" | "restarting" | "stopping" | "stopped";

export interface PlatformStatus {
    configured: boolean;
    connected: boolean;
    realtime: {
        connected: boolean;
        authenticated: boolean;
    };
    user: UserProfile | null;
    channel: string | null;
    widgetModerationUrl: string | null;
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
