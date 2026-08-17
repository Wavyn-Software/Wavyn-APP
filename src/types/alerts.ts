// src/types/alerts.ts
import type { EventType } from "./events";

export interface AlertData {
    id: string;

    type: EventType;

    title: string;

    subtitle: string;

    message?: string;

    image?: string;

    sound?: string;

    duration: number;
}
