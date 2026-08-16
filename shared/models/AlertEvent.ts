// shared/models/AlertEvent.ts

import type { Platform } from "@/shared/platform/Platform";

export interface AlertEvent {
    type: string;

    provider: string;

    platform: Platform;

    payload: Record<string, unknown>;
}
