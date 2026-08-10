// server/services/ApplicationStatusService.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import ApplicationNotifier from "@/server/infrastructure/websocket/ApplicationNotifier";

import StreamElementsJwtService from "@/server/modules/streamelements/services/StreamElementsJwtService";
import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import StreamElementsUserService from "@/server/modules/streamelements/services/StreamElementsUserService";
import TwitchOAuthService from "@/server/modules/twitch/services/TwitchOAuthService";

import ApplicationEventBus from "@/server/events/ApplicationEventBus";
import ApplicationService from "./ApplicationService";

class ApplicationStatusService {
    constructor() {
        ApplicationEventBus.subscribeStatusChanged(() => {
            this.notifyChanged();
        });
    }

    getStatus(socketConnected = false): ApplicationStatus {
        return {
            application: {
                state: ApplicationService.getState()
            },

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
