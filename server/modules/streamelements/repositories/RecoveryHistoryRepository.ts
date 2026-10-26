// server/modules/streamelements/repositories/RecoveryHistoryRepository.ts

import Database from "@/server/database/Database";

import type { RecoveryResult } from "@/shared/models/RecoveryResult";

class RecoveryHistoryRepository {
    create(result: RecoveryResult) {
        Database.prepare(
            `
            INSERT INTO recovery_history(
                provider,
                platform,
                started_at,
                finished_at,
                duration,
                total,
                imported,
                skipped,
                success,
                error
            )
            VALUES(
                ?,?,?,?,?,?,?,?,?,?
            )
        `
        ).run(
            result.provider,
            result.platform,
            result.startedAt,
            result.finishedAt,
            result.duration,
            result.total,
            result.imported,
            result.skipped,
            result.success ? 1 : 0,
            result.error ?? null
        );
    }

    latest(provider: string, platform: string) {
        return Database.prepare(
            `
            SELECT *

            FROM recovery_history

            WHERE provider = ?

            AND platform = ?

            ORDER BY finished_at DESC

            LIMIT 1
        `
        ).get(provider, platform);
    }
}

export default new RecoveryHistoryRepository();
