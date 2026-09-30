// src/hooks/useLinealChatSettings.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS, type MultiChatSettings } from "@/shared/models/MultiChatSettings";

const AUTOSAVE_DELAY = 500;

interface UseMultiChatSettingsOptions {
    onSaved?: (settings: MultiChatSettings) => void;
}

export default function useMultiChatSettings(options: UseMultiChatSettingsOptions = {}) {
    const [settingsState, setSettingsState] = useState<MultiChatSettings>(DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS);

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
            const response = await fetch("/api/multi-chat/settings", {
                cache: "no-store"
            });

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as MultiChatSettings;

            skipNextSave.current = true;
            setSettingsState(data);

            loaded.current = true;
        } catch (error) {
            console.error("[useChatSettings] Error cargando configuración:", error);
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
                const response = await fetch("/api/multi-chat/settings", {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(settingsState)
                });

                if (!response.ok) {
                    throw new Error("No se pudo guardar la configuración de Chat.");
                }

                const data = (await response.json()) as {
                    ok: boolean;
                    settings: MultiChatSettings;
                };

                onSavedRef.current?.(data.settings);
            } catch (error) {
                console.error("[useChatSettings] Error guardando configuración:", error);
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

    const setSettings = useCallback((value: MultiChatSettings | ((current: MultiChatSettings) => MultiChatSettings)) => {
        setSettingsState(value);
    }, []);

    const updateFromServer = useCallback((updatedSettings: MultiChatSettings) => {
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
