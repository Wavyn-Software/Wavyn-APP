// src/hooks/useStartingSoonSettings.ts

"use client";

import { type CustomCodeOverlaySettings, DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS } from "@/shared/models/CustomCodeOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useStartingSoonSettings(options?: OverlaySettingsOptions<CustomCodeOverlaySettings>) {
    return useOverlaySettings<CustomCodeOverlaySettings>(
        { endpoint: "/api/starting-soon", defaults: DEFAULT_CUSTOM_CODE_OVERLAY_SETTINGS, label: "Starting Soon" },
        options
    );
}
