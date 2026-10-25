// shared/models/CustomCodeOverlaySettings.ts

/**
 * Ajustes de los overlays que solo admiten código personalizado
 * (Starting Soon, Be Right Back y Ending).
 */
export interface CustomCodeOverlaySettings {
    customOverlay: boolean;

    html: string;
    css: string;
    js: string;
}

export const DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS: CustomCodeOverlaySettings = {
    customOverlay: false,

    html: "",
    css: "",
    js: ""
};
