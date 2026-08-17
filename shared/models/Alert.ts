// shared/models/Alert.ts

import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { Platform } from "@/shared/platform/Platform";
import type AlertStatus from "./AlertStatus";

export interface Alert {
    id: string;

    platform: Platform;

    type: StreamElementsEventType;

    provider: string;

    payload: unknown;

    status: AlertStatus;

    priority: number;

    created_at: number;

    started_at: number | null;

    finished_at: number | null;
}
