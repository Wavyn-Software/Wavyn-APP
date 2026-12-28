// shared/models/AlertView.ts
import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { AlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import type { AlertTtsSettings } from "./AlertTtsSettings";
import type { CustomOverlaySettings } from "./CustomOverlaySettings";
import type { Platform } from "@wavyn/core/shared/Platform";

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

    /** Volumen del sonido (0-1) de la variante que le toca. El del TTS va en `tts.volume`. */
    soundVolume?: number;

    image: string | null;

    tts?: AlertTtsSettings;

    visual: AlertVisualSettings;

    custom: CustomOverlaySettings;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada tipo de alerta tiene el suyo
    payload: any;
}
