// src/hooks/useChatSettings.ts

"use client";

import { type ChatOverlaySettings, DEFAULT_CHAT_OVERLAY_SETTINGS } from "@/shared/models/ChatOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useChatSettings(options?: OverlaySettingsOptions<ChatOverlaySettings>) {
    return useOverlaySettings<ChatOverlaySettings>(
        { endpoint: "/api/chat/settings", defaults: DEFAULT_CHAT_OVERLAY_SETTINGS, label: "Chat" },
        options
    );
}
