// src/hooks/useChatSettings.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { type ChatOverlaySettings, DEFAULT_CHAT_OVERLAY_SETTINGS } from "@/shared/models/ChatOverlaySettings";

interface UseChatSettingsOptions {
    onSaved?(settings: ChatOverlaySettings): void;
}

const AUTOSAVE_DELAY = 500;

export default function useChatSettings(options: UseChatSettingsOptions = {}) {
    const [settings, setSettings] = useState<ChatOverlaySettings>(DEFAULT_CHAT_OVERLAY_SETTINGS);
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
            const response = await fetch("/api/chat", {
                cache: "no-store"
            });

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as ChatOverlaySettings;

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
                const response = await fetch("/api/chat", {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(settings)
                });

                if (!response.ok) {
                    throw new Error("No se pudo guardar la configuración del chat.");
                }

                const data = (await response.json()) as {
                    ok: boolean;
                    settings: ChatOverlaySettings;
                };

                onSavedRef.current?.(data.settings);
            } catch (error) {
                console.error("Error guardando configuración del chat:", error);
            } finally {
                setSaving(false);
            }
        }, AUTOSAVE_DELAY);

        return () => {
            window.clearTimeout(timeout);
        };
    }, [settings, loading]);

    const updateFromServer = useCallback((settings: ChatOverlaySettings) => {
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
