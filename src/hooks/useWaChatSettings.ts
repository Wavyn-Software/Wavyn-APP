// src/hooks/useWaChatSettings.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_WACHAT_OVERLAY_SETTINGS, type WaChatOverlaySettings } from "@/shared/models/WaChatOverlaySettings";

const AUTOSAVE_DELAY = 500;

interface UseWaChatSettingsOptions {
    onSaved?: (settings: WaChatOverlaySettings) => void;
}

export default function useWaChatSettings(options: UseWaChatSettingsOptions = {}) {
    const [settingsState, setSettingsState] = useState<WaChatOverlaySettings>(DEFAULT_WACHAT_OVERLAY_SETTINGS);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const loaded = useRef(false);
    const skipNextSave = useRef(false);
    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const onSavedRef = useRef(options.onSaved);

    useEffect(() => {
        onSavedRef.current = options.onSaved;
    }, [options.onSaved]);

    const load = useCallback(async () => {
        setLoading(true);

        try {
            const response = await fetch("/api/wa-chat/settings", {
                cache: "no-store"
            });

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as WaChatOverlaySettings;

            skipNextSave.current = true;
            setSettingsState(data);

            loaded.current = true;
        } catch (error) {
            console.error("[useWaChatSettings] Error cargando configuración:", error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();

        return () => {
            if (saveTimeout.current) {
                clearTimeout(saveTimeout.current);
                saveTimeout.current = null;
            }
        };
    }, [load]);

    useEffect(() => {
        if (!loaded.current || loading) {
            return;
        }

        if (skipNextSave.current) {
            skipNextSave.current = false;
            return;
        }

        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
        }

        saveTimeout.current = setTimeout(async () => {
            saveTimeout.current = null;
            setSaving(true);

            try {
                const response = await fetch("/api/wa-chat/settings", {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(settingsState)
                });

                if (!response.ok) {
                    throw new Error("No se pudo guardar la configuración de WaChat.");
                }

                const data = (await response.json()) as {
                    ok: boolean;
                    settings: WaChatOverlaySettings;
                };

                onSavedRef.current?.(data.settings);
            } catch (error) {
                console.error("[useWaChatSettings] Error guardando configuración:", error);
            } finally {
                setSaving(false);
            }
        }, AUTOSAVE_DELAY);

        return () => {
            if (saveTimeout.current) {
                clearTimeout(saveTimeout.current);
                saveTimeout.current = null;
            }
        };
    }, [settingsState, loading]);

    const setSettings = useCallback(
        (value: WaChatOverlaySettings | ((current: WaChatOverlaySettings) => WaChatOverlaySettings)) => {
            setSettingsState(value);
        },
        []
    );

    const updateFromServer = useCallback((updatedSettings: WaChatOverlaySettings) => {
        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
            saveTimeout.current = null;
        }

        skipNextSave.current = true;
        setSettingsState(updatedSettings);
    }, []);

    return {
        settings: settingsState,
        setSettings,
        loading,
        saving,
        reload: load,
        updateFromServer
    };
}
