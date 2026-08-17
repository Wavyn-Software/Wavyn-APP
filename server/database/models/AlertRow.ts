import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type AlertStatus from "@/shared/models/AlertStatus";

import type { Platform } from "@/shared/platform/Platform";

export interface AlertRow {
    id: string;

    platform: Platform;

    type: StreamElementsEventType;

    provider: string;

    payload: string;

    status: AlertStatus;

    priority: number;

    created_at: number;

    started_at: number | null;

    finished_at: number | null;
}
