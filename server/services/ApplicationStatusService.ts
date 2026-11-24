// server/services/ApplicationStatusService.ts

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import ApplicationNotifier from "@/server/services/ApplicationNotifier";

import { Platform } from "@/shared/platform/Platform";

import StreamElementsJwtService from "@/server/modules/streamelements/services/StreamElementsJwtService";
import StreamElementsRealtimeService from "@/server/modules/streamelements/services/StreamElementsRealtimeService";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";
import StreamElementsUserService from "@/server/modules/streamelements/services/StreamElementsUserService";

import ApplicationEventBus from "@/server/events/ApplicationEventBus";
import KickEventsService from "@/server/modules/kick/services/KickEventsService";
import TwitchModerationService from "@/server/modules/twitch/services/TwitchModerationService";
import ApplicationService from "./ApplicationService";
import BackendHealthService from "./BackendHealthService";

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

        const configured = StreamElementsJwtService.isConfigured(platform);

        const user = StreamElementsUserService.get(platform);

        return {
            configured,

            connected: configured && user !== null,

            realtime: {
                connected: StreamElementsRealtimeService.isConnected(platform),

                authenticated: StreamElementsRealtimeService.isAuthenticated(platform),

                ...StreamElementsRealtimeService.getHealth(platform)
            },

            events: this.getEventsHealth(platform),

            user,

            channel: StreamElementsService.getChannel(platform),

            widgetModeration: {
                connected: Boolean(accessToken) && Boolean(refreshToken),
                url,
                accessToken,
                refreshToken,
                expiresAt: StreamElementsService.getWidgetModerationExpiresAt(platform)
            }
        };
    }

    /** Eventos de la cuenta conectada en Wavyn (además de StreamElements): EventSub de Twitch, webhooks de Kick. */
    private getEventsHealth(platform: Platform) {
        switch (platform) {
            case Platform.Twitch:
                return TwitchModerationService.getEventsHealth();
            case Platform.Kick:
                return KickEventsService.getEventsHealth();
            default:
                return null;
        }
    }

    getStatus(socketConnected = false): ApplicationStatus {
        return {
            application: {
                state: ApplicationService.getState()
            },

            backend: BackendHealthService.getStatus(),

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
