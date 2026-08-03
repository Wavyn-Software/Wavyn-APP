// shared/models/ApplicationStatus.ts

import type { TwitchProfile } from "./TwitchProfile";

export interface ApplicationStatus {
    socket: {
        connected: boolean;
    };

    twitch: {
        connected: boolean;

        user: TwitchProfile | null;
    };

    streamElements: {
        connected: boolean;

        realtime: {
            connected: boolean;

            authenticated: boolean;
        };

        channel: string | null;

        username: string | null;

        displayName: string | null;
    };
}
