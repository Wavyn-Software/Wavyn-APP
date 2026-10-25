// src/hooks/useSocialMediaSettings.ts

"use client";

import { DEFAULT_SOCIAL_MEDIA_SETTINGS, type SocialMediaSettings } from "@/shared/models/SocialMediaSettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useSocialMediaSettings(options?: OverlaySettingsOptions<SocialMediaSettings>) {
    return useOverlaySettings<SocialMediaSettings>(
        { endpoint: "/api/social-media", defaults: DEFAULT_SOCIAL_MEDIA_SETTINGS, label: "Redes Sociales" },
        options
    );
}
