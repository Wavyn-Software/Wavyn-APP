// server/services/ApplicationStatusService.ts
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import StreamElementsRealtimeService from "../modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsService from "../modules/streamelements/services/StreamElementsService";
import TwitchOAuthService from "./TwitchOAuthService";

import ApplicationNotifier from "@/server/websocket/ApplicationNotifier";
import StreamElementsJwtService from "../modules/streamelements/services/StreamElementsJwtService";
import StreamElementsUserService from "../modules/streamelements/services/StreamElementsUserService";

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
