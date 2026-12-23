// shared/models/AlertEvent.ts

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { Platform } from "@wavyn/core/shared/Platform";

export interface AlertEvent {
    type: StreamElementsEventType;

    provider: string;

    platform: Platform;

    payload: Record<string, unknown>;
}
