// server/modules/streamelements/services/StreamElementsService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";

import { Platform } from "@/shared/platform/Platform";
import { SettingsKey } from "@/shared/settings/SettingsKey";

const DEFAULT_RECOVERY_MONTHS = 3;

class StreamElementsService {
    private getChannelKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_CHANNEL;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_CHANNEL;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_CHANNEL;
        }
    }

    private getLastSyncKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_LAST_SYNC;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_LAST_SYNC;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_LAST_SYNC;
        }
    }

    private getLastEventIdKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_LAST_EVENT_ID;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_LAST_EVENT_ID;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_LAST_EVENT_ID;
        }
    }

    private getWidgetModerationUrlKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_WIDGET_MODERATION_URL;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_WIDGET_MODERATION_URL;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_URL;
        }
    }

    private getLastRecoveryKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_LAST_RECOVERY;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_LAST_RECOVERY;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_LAST_RECOVERY;
        }
    }

    private getWidgetModerationClientIdKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_WIDGET_MODERATION_CLIENT_ID;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_WIDGET_MODERATION_CLIENT_ID;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_CLIENT_ID;
        }
    }

    private getWidgetModerationAccessTokenKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_WIDGET_MODERATION_ACCESS_TOKEN;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_WIDGET_MODERATION_ACCESS_TOKEN;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_ACCESS_TOKEN;
        }
    }

    private getWidgetModerationRefreshTokenKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_WIDGET_MODERATION_REFRESH_TOKEN;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_WIDGET_MODERATION_REFRESH_TOKEN;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_REFRESH_TOKEN;
        }
    }

    private getWidgetModerationExpiresAtKey(platform: Platform): SettingsKey {
        switch (platform) {
            case Platform.Twitch:
                return SettingsKey.STREAMELEMENTS_TWITCH_WIDGET_MODERATION_EXPIRES_AT;

            case Platform.Kick:
                return SettingsKey.STREAMELEMENTS_KICK_WIDGET_MODERATION_EXPIRES_AT;

            case Platform.YouTube:
                return SettingsKey.STREAMELEMENTS_YOUTUBE_WIDGET_MODERATION_EXPIRES_AT;
        }
    }

    getChannel(platform: Platform): string | null {
        return SettingsRepository.get(this.getChannelKey(platform));
    }

    setChannel(platform: Platform, channelId: string) {
        SettingsRepository.set(this.getChannelKey(platform), channelId);
    }

    clearChannel(platform: Platform) {
        SettingsRepository.remove(this.getChannelKey(platform));
    }

    getLastSync(platform: Platform): number {
        return Number(SettingsRepository.get(this.getLastSyncKey(platform)) ?? "0");
    }

    setLastSync(platform: Platform, timestamp: number) {
        SettingsRepository.set(this.getLastSyncKey(platform), String(timestamp));
    }

    getLastEventId(platform: Platform): string | null {
        return SettingsRepository.get(this.getLastEventIdKey(platform));
    }

    setLastEventId(platform: Platform, eventId: string) {
        SettingsRepository.set(this.getLastEventIdKey(platform), eventId);
    }

    getRecoveryMonths(): number {
        return Number(SettingsRepository.get(SettingsKey.STREAMELEMENTS_RECOVERY_MONTHS) ?? DEFAULT_RECOVERY_MONTHS);
    }

    initializeSyncPoint(platform: Platform) {
        if (this.getLastSync(platform) > 0) {
            return;
        }

        const recoveryDate = new Date();

        recoveryDate.setMonth(recoveryDate.getMonth() - this.getRecoveryMonths());

        this.setLastSync(platform, recoveryDate.getTime());
    }

    getLastRecovery(platform: Platform): number {
        return Number(SettingsRepository.get(this.getLastRecoveryKey(platform)) ?? "0");
    }

    setLastRecovery(platform: Platform, timestamp: number) {
        SettingsRepository.set(this.getLastRecoveryKey(platform), String(timestamp));
    }

    getWidgetModerationUrl(platform: Platform): string | null {
        return SettingsRepository.get(this.getWidgetModerationUrlKey(platform));
    }

    setWidgetModerationUrl(platform: Platform, url: string) {
        SettingsRepository.set(this.getWidgetModerationUrlKey(platform), url);
    }

    clearWidgetModerationUrl(platform: Platform) {
        SettingsRepository.remove(this.getWidgetModerationUrlKey(platform));
    }

    getWidgetModerationClientId(platform: Platform): string | null {
        return SettingsRepository.get(this.getWidgetModerationClientIdKey(platform));
    }

    setWidgetModerationClientId(platform: Platform, clientId: string) {
        SettingsRepository.set(this.getWidgetModerationClientIdKey(platform), clientId);
    }

    clearWidgetModerationClientId(platform: Platform) {
        SettingsRepository.remove(this.getWidgetModerationClientIdKey(platform));
    }

    getWidgetModerationAccessToken(platform: Platform): string | null {
        return SettingsRepository.get(this.getWidgetModerationAccessTokenKey(platform));
    }

    setWidgetModerationAccessToken(platform: Platform, accessToken: string) {
        SettingsRepository.set(this.getWidgetModerationAccessTokenKey(platform), accessToken);
    }

    clearWidgetModerationAccessToken(platform: Platform) {
        SettingsRepository.remove(this.getWidgetModerationAccessTokenKey(platform));
    }

    getWidgetModerationRefreshToken(platform: Platform): string | null {
        return SettingsRepository.get(this.getWidgetModerationRefreshTokenKey(platform));
    }

    setWidgetModerationRefreshToken(platform: Platform, refreshToken: string) {
        SettingsRepository.set(this.getWidgetModerationRefreshTokenKey(platform), refreshToken);
    }

    clearWidgetModerationRefreshToken(platform: Platform) {
        SettingsRepository.remove(this.getWidgetModerationRefreshTokenKey(platform));
    }

    getWidgetModerationExpiresAt(platform: Platform): number | null {
        return Number(SettingsRepository.get(this.getWidgetModerationExpiresAtKey(platform)) ?? null);
    }

    setWidgetModerationExpiresAt(platform: Platform, expiresAt: number) {
        SettingsRepository.set(this.getWidgetModerationExpiresAtKey(platform), String(expiresAt));
    }

    clearWidgetModerationExpiresAt(platform: Platform) {
        SettingsRepository.remove(this.getWidgetModerationExpiresAtKey(platform));
    }
}

export default new StreamElementsService();
