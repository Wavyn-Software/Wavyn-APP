// src/hooks/useLinealChatSettings.ts

"use client";

import { DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS, type LinealChatOverlaySettings } from "@/shared/models/LinealChatOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useLinealChatSettings(options?: OverlaySettingsOptions<LinealChatOverlaySettings>) {
    return useOverlaySettings<LinealChatOverlaySettings>(
        { endpoint: "/api/lineal-chat/settings", defaults: DEFAULT_LINEAL_CHAT_OVERLAY_SETTINGS, label: "Lineal Chat" },
        options
    );
}
