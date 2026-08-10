// shared/models/ApplicationStatus.ts

import type { UserProfile } from "./UserProfile";

export type ApplicationState = "starting" | "running" | "restarting" | "stopping" | "stopped";

export interface ApplicationStatus {
    application: {
        state: ApplicationState;
    };

    socket: {
        connected: boolean;
    };

    twitch: {
        connected: boolean;

        user: UserProfile | null;
    };

    streamElements: {
        configured: boolean;

        connected: boolean;

        realtime: {
            connected: boolean;

            authenticated: boolean;
        };

        user: UserProfile | null;

        channel: string | null;
    };
}
