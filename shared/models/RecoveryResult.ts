// shared/models/RecoveryResult.ts

import type { Platform } from "@/shared/platform/Platform";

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
