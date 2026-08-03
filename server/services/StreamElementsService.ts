// server/services/StreamElementsService.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";

import StreamElementsApi from "./StreamElementsApi";
import ApplicationStatusService from "./ApplicationStatusService";

const DEFAULT_RECOVERY_MONTHS = 3;

class StreamElementsService {
    async synchronizeUser() {
        const user = await StreamElementsApi.getCurrentUser();

        SettingsRepository.set("streamelements.channel", user._id);

        SettingsRepository.set("streamelements.username", user.username);

        SettingsRepository.set("streamelements.display_name", user.displayName);

        ApplicationStatusService.notifyChanged();

        return user;
    }

    getChannel() {
        return SettingsRepository.get("streamelements.channel");
    }

    getUsername() {
        return SettingsRepository.get("streamelements.username");
    }

    getDisplayName() {
        return SettingsRepository.get("streamelements.display_name");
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
}

export default new StreamElementsService();
