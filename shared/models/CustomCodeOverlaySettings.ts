// shared/models/CustomCodeOverlaySettings.ts

import type { CustomDesigns } from "./customDesigns";

/**
 * Ajustes de los overlays que solo admiten código personalizado
 * (Starting Soon, Be Right Back y Ending).
 */
export interface CustomCodeOverlaySettings extends CustomDesigns {
    customOverlay: boolean;
}

export const DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS: CustomCodeOverlaySettings = {
    customOverlay: false,

    html: "",
    css: "",
    js: ""
};
