// server/modules/streamelements/services/StreamElementsRecoveryService.ts

import RecoveryHistoryRepository from "@/server/modules/streamelements/repositories/RecoveryHistoryRepository";
import StreamElementsApi from "@/server/modules/streamelements/services/StreamElementsApi";
import StreamElementsEventProcessor from "@/server/modules/streamelements/services/StreamElementsEventProcessor";
import StreamElementsService from "@/server/modules/streamelements/services/StreamElementsService";

import type { RecoveryResult } from "@/shared/models/RecoveryResult";
import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";

import { Platform } from "@/shared/platform/Platform";

interface ImportResult {
    total: number;
    imported: number;
    skipped: number;
}

interface RecoveryState {
    after: number;
    before?: number;
    imported: number;
    skipped: number;
    total: number;
}

class StreamElementsRecoveryService {
    #running = false;

    async initialize() {
        if (this.#running) {
            return;
        }

        this.#running = true;

        try {
            const result = await this.recover(Platform.Twitch);

            RecoveryHistoryRepository.create(result);

            StreamElementsService.setLastRecovery(Date.now());

            console.info(`[StreamElements] Recuperación finalizada (${result.imported}/${result.total})`);
        } catch (error) {
            console.error("[StreamElements] Error durante la recuperación:", error);
        } finally {
            this.#running = false;
        }
    }

    private async recover(platform: Platform): Promise<RecoveryResult> {
        const startedAt = Date.now();

        const state: RecoveryState = {
            after: StreamElementsService.getLastSync(),
            before: Date.now(),
            imported: 0,
            skipped: 0,
            total: 0
        };

        try {
            const channel = StreamElementsService.getChannel(platform);

            if (!channel) {
                return {
                    provider: "streamelements",
                    startedAt,
                    finishedAt: startedAt,
                    duration: 0,
                    total: 0,
                    imported: 0,
                    skipped: 0,
                    success: true
                };
            }

            let newestActivity: StreamElementsActivity | null = null;

            let hasMore = true;

            while (hasMore) {
                const { result, activities } = await this.recoverPage(platform, channel, state.after, state.before);

                state.total += result.total;
                state.imported += result.imported;
                state.skipped += result.skipped;

                if (!newestActivity && activities.length > 0) {
                    newestActivity = activities[0];
                }

                hasMore = activities.length === 100;

                if (hasMore) {
                    state.before = new Date(activities[activities.length - 1].createdAt).getTime() - 1;
                }
            }

            if (newestActivity) {
                StreamElementsService.setLastSync(new Date(newestActivity.createdAt).getTime());

                StreamElementsService.setLastEventId(newestActivity._id);
            }
        } catch (error) {
            const finishedAt = Date.now();

            return {
                provider: "streamelements",
                startedAt,
                finishedAt,
                duration: finishedAt - startedAt,
                total: 0,
                imported: 0,
                skipped: 0,
                success: false,
                error: error instanceof Error ? error.message : String(error)
            };
        }

        const finishedAt = Date.now();

        return {
            provider: "streamelements",
            startedAt,
            finishedAt,
            duration: finishedAt - startedAt,
            total: state.total,
            imported: state.imported,
            skipped: state.skipped,
            success: true
        };
    }

    private async recoverPage(
        platform: Platform,
        channel: string,
        after: number,
        before?: number
    ): Promise<{
        result: ImportResult;
        activities: StreamElementsActivity[];
    }> {
        const activities = await StreamElementsApi.getActivities(platform, channel, {
            after,
            before,
            limit: 100,
            types: ["follow", "subscriber", "cheer", "raid", "tip"]
        });

        const result = this.processActivities(activities);

        return {
            result,
            activities
        };
    }

    private processActivities(activities: readonly StreamElementsActivity[]): ImportResult {
        let imported = 0;
        let skipped = 0;

        for (const activity of activities) {
            try {
                if (StreamElementsEventProcessor.process(activity)) {
                    imported++;
                } else {
                    skipped++;
                }
            } catch (error) {
                console.error("[StreamElementsRecovery]", activity, error);

                skipped++;
            }
        }

        return {
            total: activities.length,
            imported,
            skipped
        };
    }
}

export default new StreamElementsRecoveryService();
