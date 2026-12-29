// shared/models/RecoveryResult.ts

import type { Platform } from "@wavyn/core/shared/Platform";

export interface RecoveryResult {
    provider: string;

    platform: Platform;

    startedAt: number;

    finishedAt: number;

    duration: number;

    total: number;

    imported: number;

    skipped: number;

    success: boolean;

    error?: string;
}
