// src/hooks/useEventSettings.ts

"use client";

import { useCallback, useEffect, useState } from "react";

import { DEFAULT_EVENT_OVERLAY_SETTINGS, type EventOverlaySettings } from "@/shared/models/EventOverlaySettings";

export default function useEventSettings() {
    const [settings, setSettings] = useState<EventOverlaySettings>(DEFAULT_EVENT_OVERLAY_SETTINGS);

    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);

        try {
            const response = await fetch("/api/event");

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as EventOverlaySettings;

            setSettings(data);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    return {
        settings,

        setSettings,

        loading,

        reload: load
    };
}
