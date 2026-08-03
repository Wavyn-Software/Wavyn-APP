// server/services/StreamElementsService.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import StreamElementsRealtimeService from "./StreamElementsRealtimeService";
import StreamElementsService from "./StreamElementsService";
import TwitchOAuthService from "./TwitchOAuthService";

class ApplicationStatusService {
    getStatus(): ApplicationStatus {
        return {
            socket: {
                connected: false
            },

            twitch: {
                connected: TwitchOAuthService.isAuthenticated(),

                user: TwitchOAuthService.getUser()
            },

            streamElements: {
                connected: StreamElementsService.getChannel() !== null,

                realtime: {
                    connected: StreamElementsRealtimeService.isConnected(),

                    authenticated: StreamElementsRealtimeService.isAuthenticated()
                },

                channel: StreamElementsService.getChannel(),

                username: StreamElementsService.getUsername(),

                displayName: StreamElementsService.getDisplayName()
            }
        };
    }
}

export default new ApplicationStatusService();
