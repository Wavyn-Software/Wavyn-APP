import type { CustomDesigns } from "./customDesigns";

export interface CustomOverlaySettings extends CustomDesigns {
    isCustom: boolean;
}

export const DEFAULT_CUSTOM_OVERLAY_SETTINGS: CustomOverlaySettings = {
    isCustom: false,
    html: "",
    js: "",
    css: ""
};

export function parseCustomOverlaySettings(value?: Partial<CustomOverlaySettings> | null): CustomOverlaySettings {
    return {
        ...DEFAULT_CUSTOM_OVERLAY_SETTINGS,
        ...value,
        isCustom: value?.isCustom === true,
        html: typeof value?.html === "string" ? value.html : "",
        js: typeof value?.js === "string" ? value.js : "",
        css: typeof value?.css === "string" ? value.css : ""
    };
}
