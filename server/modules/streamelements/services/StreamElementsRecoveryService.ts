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
            for (const platform of Object.values(Platform)) {
                const channel = StreamElementsService.getChannel(platform);

                if (!channel) {
                    console.info(`[StreamElements:${platform}] No configurado, omitiendo recuperación.`);

                    continue;
                }

                const result = await this.recover(platform);

                RecoveryHistoryRepository.create(result);

                if (result.success) {
                    StreamElementsService.setLastRecovery(platform, Date.now());
                }

                console.info(`[StreamElements:${platform}] Recuperación finalizada (${result.imported}/${result.total})`);
            }
        } catch (error) {
            console.error("[StreamElements] Error durante la recuperación:", error);
        } finally {
            this.#running = false;
        }
    }

    readonly #recovering = new Set<Platform>();

    /**
     * Recupera las actividades de una plataforma desde la última sincronización: tras volver a conectar el realtime, las
     * que llegaron mientras estaba caído (las ya procesadas se descartan por su id).
     */
    async recoverPlatform(platform: Platform) {
        if (this.#running || this.#recovering.has(platform) || !StreamElementsService.getChannel(platform)) {
            return;
        }

        this.#recovering.add(platform);

        try {
            const result = await this.recover(platform);

            RecoveryHistoryRepository.create(result);

            if (result.success) {
                StreamElementsService.setLastRecovery(platform, Date.now());
            }

            console.info(`[StreamElements:${platform}] Recuperación tras reconectar (${result.imported}/${result.total})`);
        } catch (error) {
            console.error(`[StreamElements:${platform}] Error recuperando actividades:`, error);
        } finally {
            this.#recovering.delete(platform);
        }
    }

    private async recover(platform: Platform): Promise<RecoveryResult> {
        const startedAt = Date.now();

        StreamElementsService.initializeSyncPoint(platform);

        const state: RecoveryState = {
            after: StreamElementsService.getLastSync(platform),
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
                    platform,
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
                StreamElementsService.setLastSync(platform, new Date(newestActivity.createdAt).getTime());

                StreamElementsService.setLastEventId(platform, newestActivity._id);
            }
        } catch (error) {
            const finishedAt = Date.now();

            return {
                provider: "streamelements",
                platform,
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
            platform,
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
            types: ["follow", "subscriber", "communityGiftPurchase", "cheer", "raid", "tip", "sponsor", "superchat"]
        });

        const result = this.processActivities(platform, activities);

        return {
            result,
            activities
        };
    }

    private processActivities(platform: Platform, activities: readonly StreamElementsActivity[]): ImportResult {
        let imported = 0;
        let skipped = 0;

        for (const activity of activities) {
            try {
                if (StreamElementsEventProcessor.process(platform, activity, { recovered: true })) {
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
