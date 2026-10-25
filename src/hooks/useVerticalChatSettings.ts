// src/hooks/useVerticalChatSettings.ts

"use client";

import {
    DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS,
    type VerticalChatOverlaySettings
} from "@/shared/models/VerticalChatOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useVerticalChatSettings(options?: OverlaySettingsOptions<VerticalChatOverlaySettings>) {
    return useOverlaySettings<VerticalChatOverlaySettings>(
        { endpoint: "/api/vertical-chat/settings", defaults: DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS, label: "Vertical Chat" },
        options
    );
}
