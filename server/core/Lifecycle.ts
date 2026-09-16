// server/core/Lifecycle.ts

export interface Lifecycle {
    initialize(): Promise<void> | void;

    shutdown(): Promise<void> | void;
}
