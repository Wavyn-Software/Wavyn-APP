// server/services/ApplicationStatusService.ts
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import StreamElementsRealtimeService from "./StreamElementsRealtimeService";
import StreamElementsService from "./StreamElementsService";
import TwitchOAuthService from "./TwitchOAuthService";

import ApplicationNotifier from "@/server/websocket/ApplicationNotifier";
import StreamElementsJwtService from "./StreamElementsJwtService";
import StreamElementsUserService from "./StreamElementsUserService";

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
                configured: StreamElementsJwtService.isConfigured(),

                connected: StreamElementsJwtService.isConfigured() && StreamElementsUserService.get() !== null,

                realtime: {
                    connected: StreamElementsRealtimeService.isConnected(),

                    authenticated: StreamElementsRealtimeService.isAuthenticated()
                },

                user: StreamElementsUserService.get(),

                channel: StreamElementsService.getChannel()
            }
        };
    }

    notifyChanged() {
        ApplicationNotifier.broadcast(this.getStatus());
    }
}

export default new ApplicationStatusService();
