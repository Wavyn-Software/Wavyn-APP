// src/hooks/useSocialMediaSettings.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_SOCIAL_MEDIA_SETTINGS, type SocialMediaSettings } from "@/shared/models/SocialMediaSettings";

interface UseSocialMediaSettingsOptions {
    onSaved?(settings: SocialMediaSettings): void;
}

const AUTOSAVE_DELAY = 500;

export default function useSocialMediaSettings(options: UseSocialMediaSettingsOptions = {}) {
    const [settings, setSettings] = useState<SocialMediaSettings>(DEFAULT_SOCIAL_MEDIA_SETTINGS);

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
            const response = await fetch("/api/social-media", {
                cache: "no-store"
            });

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as SocialMediaSettings;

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
                const response = await fetch("/api/social-media", {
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
                    settings: SocialMediaSettings;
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

    const updateFromServer = useCallback((settings: SocialMediaSettings) => {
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
