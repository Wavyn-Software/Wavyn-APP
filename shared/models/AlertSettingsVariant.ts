// shared/models/AlertSettingsVariant.ts

import type { AlertTtsSettings } from "./AlertTtsSettings";
import type { AlertVisualSettings } from "./AlertVisualSettings";
import type { CustomOverlaySettings } from "./CustomOverlaySettings";

export interface AlertSettingsVariant {
    id: string;

    threshold: number;

    conditions?: Record<string, string>;

    /**
     * false: los eventos que caen en esta variante no muestran alerta, aunque la alerta esté activada (p. ej. una
     * recompensa concreta de los puntos). Sin definir: activada.
     */
    enabled?: boolean;

    /** Solo en la general de los puntos: las recompensas (sus id) que no muestran alerta, tengan o no su variante. */
    mutedRewards?: string[];

    title: string;
    subtitle: string;

    image: string | null;
    sound: string | null;

    /** Volumen del sonido de la alerta, de 0 a 1. Sin definir: 1 (100 %). */
    soundVolume?: number;

    tts?: AlertTtsSettings;

    visual: AlertVisualSettings;

    custom: CustomOverlaySettings;
}
