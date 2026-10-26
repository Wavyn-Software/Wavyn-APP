// server/modules/streamelements/services/StreamElementsService.ts

import SettingsRepository from "@/server/modules/settings/SettingsRepository";

import type { Platform } from "@/shared/platform/Platform";
import { SettingsKey, type StreamElementsPlatformField, streamElementsKey } from "@/shared/settings/SettingsKey";

const DEFAULT_RECOVERY_MONTHS = 3;

type PlatformField = Exclude<StreamElementsPlatformField, "jwt" | "user_id" | "login" | "display_name" | "profile_image_url">;

class StreamElementsService {
    private get(platform: Platform, field: PlatformField) {
        return SettingsRepository.get(streamElementsKey(platform, field));
    }

    private set(platform: Platform, field: PlatformField, value: string | number) {
        SettingsRepository.set(streamElementsKey(platform, field), String(value));
    }

    private clear(platform: Platform, field: PlatformField) {
        SettingsRepository.remove(streamElementsKey(platform, field));
    }

    // Canal

    getChannel(platform: Platform): string | null {
        return this.get(platform, "channel");
    }

    setChannel(platform: Platform, channelId: string) {
        this.set(platform, "channel", channelId);
    }

    clearChannel(platform: Platform) {
        this.clear(platform, "channel");
    }

    // Sincronización

    getLastSync(platform: Platform): number {
        return Number(this.get(platform, "last_sync") ?? "0");
    }

    setLastSync(platform: Platform, timestamp: number) {
        this.set(platform, "last_sync", timestamp);
    }

    getLastEventId(platform: Platform): string | null {
        return this.get(platform, "last_event_id");
    }

    setLastEventId(platform: Platform, eventId: string) {
        this.set(platform, "last_event_id", eventId);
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
        return Number(this.get(platform, "last_recovery") ?? "0");
    }

    setLastRecovery(platform: Platform, timestamp: number) {
        this.set(platform, "last_recovery", timestamp);
    }

    // Widget de moderación

    getWidgetModerationUrl(platform: Platform): string | null {
        return this.get(platform, "widget_moderation_url");
    }

    setWidgetModerationUrl(platform: Platform, url: string) {
        this.set(platform, "widget_moderation_url", url);
    }

    clearWidgetModerationUrl(platform: Platform) {
        this.clear(platform, "widget_moderation_url");
    }

    getWidgetModerationClientId(platform: Platform): string | null {
        return this.get(platform, "widget_moderation_client_id");
    }

    setWidgetModerationClientId(platform: Platform, clientId: string) {
        this.set(platform, "widget_moderation_client_id", clientId);
    }

    clearWidgetModerationClientId(platform: Platform) {
        this.clear(platform, "widget_moderation_client_id");
    }

    getWidgetModerationAccessToken(platform: Platform): string | null {
        return this.get(platform, "widget_moderation_access_token");
    }

    setWidgetModerationAccessToken(platform: Platform, accessToken: string) {
        this.set(platform, "widget_moderation_access_token", accessToken);
    }

    clearWidgetModerationAccessToken(platform: Platform) {
        this.clear(platform, "widget_moderation_access_token");
    }

    getWidgetModerationRefreshToken(platform: Platform): string | null {
        return this.get(platform, "widget_moderation_refresh_token");
    }

    setWidgetModerationRefreshToken(platform: Platform, refreshToken: string) {
        this.set(platform, "widget_moderation_refresh_token", refreshToken);
    }

    clearWidgetModerationRefreshToken(platform: Platform) {
        this.clear(platform, "widget_moderation_refresh_token");
    }

    getWidgetModerationExpiresAt(platform: Platform): number | null {
        return Number(this.get(platform, "widget_moderation_expires_at") ?? null);
    }

    setWidgetModerationExpiresAt(platform: Platform, expiresAt: number) {
        this.set(platform, "widget_moderation_expires_at", expiresAt);
    }

    clearWidgetModerationExpiresAt(platform: Platform) {
        this.clear(platform, "widget_moderation_expires_at");
    }
}

export default new StreamElementsService();
