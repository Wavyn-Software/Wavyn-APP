// shared/models/AlertView.ts
import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import type { AlertTtsSettings } from "./AlertTtsSettings";
import type { CustomOverlaySettings } from "./CustomOverlaySettings";
import type { Platform } from "@/shared/platform/Platform";

export interface AlertView {
    id: string;

    type: StreamElementsEventType;

    platform: Platform;

    title: string;

    subtitle: string;

    duration: number;

    priority: number;

    enabled: boolean;

    sound: string | null;

    image: string | null;

    tts?: AlertTtsSettings;

    visual: AlertVisualSettings;

    custom: CustomOverlaySettings;

    payload: any;
}
