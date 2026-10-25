// src/hooks/useEndingSettings.ts

"use client";

import { type CustomCodeOverlaySettings, DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS } from "@/shared/models/CustomCodeOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useEndingSettings(options?: OverlaySettingsOptions<CustomCodeOverlaySettings>) {
    return useOverlaySettings<CustomCodeOverlaySettings>(
        { endpoint: "/api/ending", defaults: DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS, label: "Ending" },
        options
    );
}
