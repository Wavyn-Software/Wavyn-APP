// shared/models/AlertView.ts
import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import type { AlertTtsSettings } from "./AlertTtsSettings";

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

    tts?: AlertTtsSettings;

    visual: AlertVisualSettings;

    payload: any;
}
