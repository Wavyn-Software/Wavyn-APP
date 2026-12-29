// shared/models/Alert.ts

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { Platform } from "@wavyn/core/shared/Platform";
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

/** Proveedores de las alertas de prueba (panel y StreamElements): no se guardan en el historial. */
const TEST_ALERT_PROVIDERS = new Set(["DashboardTest", "StreamElementsTest"]);

export function isTestAlertProvider(provider: string) {
    return TEST_ALERT_PROVIDERS.has(provider);
}
