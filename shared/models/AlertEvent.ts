// shared/models/AlertEvent.ts

import type { Platform } from "@/shared/platform/Platform";

export interface AlertEvent {
    type: "follow" | "subscribe" | "cheer" | "raid" | "donation" | "subscribeGifted" | "subscribePrime";

    provider: string;

    platform: Platform;

    payload: Record<string, unknown>;
}
