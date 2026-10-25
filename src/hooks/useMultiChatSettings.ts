// src/hooks/useMultiChatSettings.ts

"use client";

import { DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS, type MultiChatSettings } from "@/shared/models/MultiChatSettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useMultiChatSettings(options?: OverlaySettingsOptions<MultiChatSettings>) {
    return useOverlaySettings<MultiChatSettings>(
        { endpoint: "/api/multi-chat/settings", defaults: DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS, label: "Multi Chat" },
        options
    );
}
