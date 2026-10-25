// src/hooks/useEventSettings.ts

"use client";

import { DEFAULT_EVENT_OVERLAY_SETTINGS, type EventOverlaySettings } from "@/shared/models/EventOverlaySettings";

import useOverlaySettings, { type OverlaySettingsOptions } from "@/hooks/useOverlaySettings";

export default function useEventSettings(options?: OverlaySettingsOptions<EventOverlaySettings>) {
    return useOverlaySettings<EventOverlaySettings>(
        { endpoint: "/api/event", defaults: DEFAULT_EVENT_OVERLAY_SETTINGS, label: "Evento" },
        options
    );
}
