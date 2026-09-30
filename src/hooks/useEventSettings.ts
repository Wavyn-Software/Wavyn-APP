// src/hooks/useEventSettings.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_EVENT_OVERLAY_SETTINGS, type EventOverlaySettings } from "@/shared/models/EventOverlaySettings";

interface UseEventSettingsOptions {
    onSaved?(settings: EventOverlaySettings): void;
}

const AUTOSAVE_DELAY = 500;

export default function useEventSettings(options: UseEventSettingsOptions = {}) {
    const [settings, setSettings] = useState<EventOverlaySettings>(DEFAULT_EVENT_OVERLAY_SETTINGS);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const loaded = useRef(false);

    const onSavedRef = useRef(options.onSaved);

    useEffect(() => {
        onSavedRef.current = options.onSaved;
    }, [options.onSaved]);

    const load = useCallback(async () => {
        setLoading(true);

        try {
            const response = await fetch("/api/event", {
                cache: "no-store"
            });

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as EventOverlaySettings;

            setSettings(data);

            loaded.current = true;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (!loaded.current || loading) {
            return;
        }

        const timeout = window.setTimeout(async () => {
            setSaving(true);

            try {
                const response = await fetch("/api/event", {
                    method: "PUT",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(settings)
                });

                if (!response.ok) {
                    throw new Error("No se pudo guardar la configuración del evento.");
                }

                const data = (await response.json()) as {
                    ok: boolean;
                    settings: EventOverlaySettings;
                };

                onSavedRef.current?.(data.settings);
            } catch (error) {
                console.error("Error guardando configuración del evento:", error);
            } finally {
                setSaving(false);
            }
        }, AUTOSAVE_DELAY);

        return () => {
            window.clearTimeout(timeout);
        };
    }, [settings, loading]);

    const updateFromServer = useCallback((settings: EventOverlaySettings) => {
        setSettings(settings);
    }, []);

    return {
        settings,
        setSettings,
        loading,
        saving,
        reload: load,
        updateFromServer
    };
}
