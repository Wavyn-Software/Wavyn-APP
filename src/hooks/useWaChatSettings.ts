// src/hooks/useWaChatSettings.ts

"use client";

import { DEFAULT_WACHAT_OVERLAY_SETTINGS, type WaChatOverlaySettings } from "@/shared/models/WaChatOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useWaChatSettings(options?: OverlaySettingsOptions<WaChatOverlaySettings>) {
    return useOverlaySettings<WaChatOverlaySettings>(
        { endpoint: "/api/wa-chat/settings", defaults: DEFAULT_WACHAT_OVERLAY_SETTINGS, label: "WA Chat" },
        options
    );
}
