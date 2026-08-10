// server/modules/streamelements/services/StreamElementsService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";
import { SettingsKey } from "@/shared/settings/SettingsKey";

const DEFAULT_RECOVERY_MONTHS = 3;

class StreamElementsService {
    getChannel(): string | null {
        return SettingsRepository.get(SettingsKey.STREAMELEMENTS_CHANNEL);
    }

    setChannel(channelId: string) {
        SettingsRepository.set(SettingsKey.STREAMELEMENTS_CHANNEL, channelId);
    }

    clearChannel() {
        SettingsRepository.remove(SettingsKey.STREAMELEMENTS_CHANNEL);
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
