// shared/models/RecoveryResult.ts

export interface RecoveryResult {
    provider: string;

    startedAt: number;

    finishedAt: number;

    duration: number;

    total: number;

    imported: number;

    skipped: number;

    success: boolean;

    error?: string;
}
