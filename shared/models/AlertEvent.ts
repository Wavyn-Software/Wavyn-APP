// shared/models/AlertEvent.ts

export interface AlertEvent {
    type: string;

    provider: string;

    payload: Record<string, unknown>;
}
