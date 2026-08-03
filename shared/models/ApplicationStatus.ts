// shared/models/ApplicationStatus.ts

import type { UserProfile } from "./UserProfile";

export interface ApplicationStatus {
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
