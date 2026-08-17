// shared/models/AlertView.ts
import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";

export interface AlertView {
    id: string;

    type: StreamElementsEventType;

    title: string;

    subtitle: string;

    duration: number;

    priority: number;

    enabled: boolean;

    sound: string | null;

    image: string | null;

    visual: AlertVisualSettings;

    payload: any;
}
