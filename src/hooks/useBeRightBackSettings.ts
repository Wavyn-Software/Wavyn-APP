// src/hooks/useBeRightBackSettings.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { type BeRightBackOverlaySettings } from "@/shared/models/BeRightBackOverlaySettings";

interface UseBeRightBackSettingsOptions {
    onSaved?(settings: BeRightBackOverlaySettings): void;
}

const AUTOSAVE_DELAY = 500;

export default function useBRBSettings(options: UseBeRightBackSettingsOptions = {}) {
    const [settings, setSettings] = useState<BeRightBackOverlaySettings>({} as BeRightBackOverlaySettings);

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
            const response = await fetch("/api/be-right-back", {
                cache: "no-store"
            });

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as BeRightBackOverlaySettings;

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
                const response = await fetch("/api/be-right-back", {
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
                    settings: BeRightBackOverlaySettings;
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

    const updateFromServer = useCallback((settings: BeRightBackOverlaySettings) => {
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
