// shared/models/AlertView.ts
import type { AlertVisualSettings } from "@/shared/alerts/alertVisualSettings";

export interface AlertView {
    id: string;

    type: string;

    title: string;

    message: string;

    duration: number;

    priority: number;

    enabled: boolean;

    sound: string | null;

    image: string | null;

    visual?: Partial<AlertVisualSettings>;

    payload: any;
}
