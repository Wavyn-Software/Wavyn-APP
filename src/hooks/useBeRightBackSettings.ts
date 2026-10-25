// src/hooks/useBeRightBackSettings.ts

"use client";

import { type CustomCodeOverlaySettings, DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS } from "@/shared/models/CustomCodeOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useBeRightBackSettings(options?: OverlaySettingsOptions<CustomCodeOverlaySettings>) {
    return useOverlaySettings<CustomCodeOverlaySettings>(
        { endpoint: "/api/be-right-back", defaults: DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS, label: "Be Right Back" },
        options
    );
}
