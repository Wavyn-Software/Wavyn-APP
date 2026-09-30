// shared/models/AlertEvent.ts

import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { Platform } from "@/shared/platform/Platform";

export interface AlertEvent {
    type: StreamElementsEventType;

    provider: string;

    platform: Platform;

    payload: Record<string, unknown>;
}
