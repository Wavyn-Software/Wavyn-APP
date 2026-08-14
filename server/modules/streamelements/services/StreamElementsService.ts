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

    getChannel(platform: Platform): string | null {
        return SettingsRepository.get(this.getChannelKey(platform));
    }

    setChannel(platform: Platform, channelId: string) {
        SettingsRepository.set(this.getChannelKey(platform), channelId);
    }

    clearChannel(platform: Platform) {
        SettingsRepository.remove(this.getChannelKey(platform));
    }

    getLastSync(): number {
        return Number(SettingsRepository.get(SettingsKey.STREAMELEMENTS_LAST_SYNC) ?? "0");
    }

    setLastSync(timestamp: number) {
        SettingsRepository.set(SettingsKey.STREAMELEMENTS_LAST_SYNC, String(timestamp));
    }

    getLastEventId(): string | null {
        return SettingsRepository.get(SettingsKey.STREAMELEMENTS_LAST_EVENT_ID);
    }

    setLastEventId(eventId: string) {
        SettingsRepository.set(SettingsKey.STREAMELEMENTS_LAST_EVENT_ID, eventId);
    }

    getRecoveryMonths(): number {
        return Number(SettingsRepository.get(SettingsKey.STREAMELEMENTS_RECOVERY_MONTHS) ?? DEFAULT_RECOVERY_MONTHS);
    }

    initializeSyncPoint() {
        if (this.getLastSync() > 0) {
            return;
        }

        const recoveryDate = new Date();

        recoveryDate.setMonth(recoveryDate.getMonth() - this.getRecoveryMonths());

        this.setLastSync(recoveryDate.getTime());
    }

    getLastRecovery(): number {
        return Number(SettingsRepository.get(SettingsKey.STREAMELEMENTS_LAST_RECOVERY) ?? "0");
    }

    setLastRecovery(timestamp: number) {
        SettingsRepository.set(SettingsKey.STREAMELEMENTS_LAST_RECOVERY, String(timestamp));
    }
}

export default new StreamElementsService();
