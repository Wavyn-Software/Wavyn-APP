import AlertStatus from "./AlertStatus";

export interface Alert {
    id: string;

    type: string;

    provider: string;

    payload: string;

    status: AlertStatus;

    priority: number;

    created_at: number;

    started_at: number | null;

    finished_at: number | null;
}
