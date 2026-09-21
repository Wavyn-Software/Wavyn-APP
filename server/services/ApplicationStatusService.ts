// server/services/ApplicationStatusService.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import ApplicationNotifier from "@/server/infrastructure/websocket/ApplicationNotifier";

import { Platform } from "@/shared/platform/Platform";

import StreamElementsJwtService from "@/server/modules/streamelements/services/StreamElementsJwtService";
import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import StreamElementsUserService from "@/server/modules/streamelements/services/StreamElementsUserService";

import ApplicationEventBus from "@/server/events/ApplicationEventBus";
import ApplicationService from "./ApplicationService";

class ApplicationStatusService {
    constructor() {
        ApplicationEventBus.subscribeStatusChanged(() => {
            this.notifyChanged();
        });
    }

    private getPlatformStatus(platform: Platform) {
        const url = StreamElementsService.getWidgetModerationUrl(platform);

        const accessToken = StreamElementsService.getWidgetModerationAccessToken(platform);

        const refreshToken = StreamElementsService.getWidgetModerationRefreshToken(platform);

        return {
            configured: StreamElementsJwtService.isConfigured(platform),

            connected: StreamElementsJwtService.isConfigured(platform) && StreamElementsUserService.get(platform) !== null,

            realtime: {
                connected: StreamElementsRealtimeService.isConnected(platform),

                authenticated: StreamElementsRealtimeService.isAuthenticated(platform)
            },

            user: StreamElementsUserService.get(platform),

            channel: StreamElementsService.getChannel(platform),

            widgetModeration: {
                connected: Boolean(url) || (Boolean(accessToken) && Boolean(refreshToken)),
                url,
                accessToken,
                refreshToken,
                expiresAt: StreamElementsService.getWidgetModerationExpiresAt(platform)
            }
        };
    }

    getStatus(socketConnected = false): ApplicationStatus {
        return {
            application: {
                state: ApplicationService.getState()
            },

            socket: {
                connected: socketConnected
            },

            streamElements: {
                twitch: this.getPlatformStatus(Platform.Twitch),

                kick: this.getPlatformStatus(Platform.Kick),

                youtube: this.getPlatformStatus(Platform.YouTube)
            }
        };
    }

    notifyChanged() {
        ApplicationNotifier.broadcast(this.getStatus());
    }
}

export default new ApplicationStatusService();
