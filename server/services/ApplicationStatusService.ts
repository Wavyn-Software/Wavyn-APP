// server/services/ApplicationStatusService.ts
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import StreamElementsRealtimeService from "./StreamElementsRealtimeService";
import StreamElementsService from "./StreamElementsService";
import TwitchOAuthService from "./TwitchOAuthService";

import ApplicationNotifier from "@/server/websocket/ApplicationNotifier";

class ApplicationStatusService {
    getStatus(socketConnected = false): ApplicationStatus {
        return {
            socket: {
                connected: socketConnected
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

    notifyChanged() {
        ApplicationNotifier.broadcast(this.getStatus());
    }
}

export default new ApplicationStatusService();
