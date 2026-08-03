// server/services/StreamElementsService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";
import ApplicationStatusService from "./ApplicationStatusService";

const DEFAULT_RECOVERY_MONTHS = 3;

class StreamElementsService {
    getChannel() {
        return SettingsRepository.get("streamelements.channel");
    }

    getLastSync() {
        return Number(SettingsRepository.get("streamelements.last_sync") ?? "0");
    }

    setLastSync(timestamp: number) {
        SettingsRepository.set("streamelements.last_sync", String(timestamp));
    }

    getLastEventId() {
        return SettingsRepository.get("streamelements.last_event_id");
    }

    setLastEventId(eventId: string) {
        SettingsRepository.set("streamelements.last_event_id", eventId);
    }

    getRecoveryMonths() {
        return Number(SettingsRepository.get("streamelements.recovery_months") ?? DEFAULT_RECOVERY_MONTHS);
    }

    initializeSyncPoint() {
        if (this.getLastSync() > 0) {
            return;
        }

        const recoveryDate = new Date();

        recoveryDate.setMonth(recoveryDate.getMonth() - this.getRecoveryMonths());

        this.setLastSync(recoveryDate.getTime());
    }

    getLastRecovery() {
        return Number(SettingsRepository.get("streamelements.last_recovery") ?? "0");
    }

    setLastRecovery(timestamp: number) {
        SettingsRepository.set("streamelements.last_recovery", String(timestamp));
    }

    setChannel(channelId: string) {
        SettingsRepository.set("streamelements.channel", channelId);

        ApplicationStatusService.notifyChanged();
    }

    clearChannel() {
        SettingsRepository.remove("streamelements.channel");

        ApplicationStatusService.notifyChanged();
    }
}

export default new StreamElementsService();
