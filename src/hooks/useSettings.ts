// src/hooks/useSettings.ts

import { useCallback, useEffect, useRef, useState } from "react";

import { apiRequest } from "@wavyn/core/lib/api";

import { t } from "@wavyn/core/i18n";

export default function useSettings() {
    const [settings, setSettings] = useState<Record<string, string>>({});

    const [loading, setLoading] = useState(true);

    const [saving, setSaving] = useState(false);

    const loaded = useRef(false);

    const savedSettings = useRef<Record<string, string>>({});

    useEffect(() => {
        void load();
    }, []);

    async function load() {
        setLoading(true);

        try {
            const rows = await apiRequest<{ key: string; value: string }[]>("/api/settings");

            const values: Record<string, string> = {};

            for (const row of rows) {
                values[row.key] = row.value;
            }

            savedSettings.current = values;

            setSettings(values);

            loaded.current = true;
        } catch (error) {
            console.error("[Settings] Error cargando la configuración:", error);
        } finally {
            setLoading(false);
        }
    }

    const save = useCallback(async () => {
        if (!loaded.current) {
            return;
        }

        const changed = Object.entries(settings).filter(([key, value]) => savedSettings.current[key] !== value);

        if (changed.length === 0) {
            return;
        }

        setSaving(true);

        try {
            await Promise.all(
                changed.map(async ([key, value]) => {
                    const response = await fetch("/api/settings", {
                        method: "PUT",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            key,
                            value
                        })
                    });

                    if (!response.ok) {
                        throw new Error(t("app.settings.couldntSave", { key }));
                    }
                })
            );

            savedSettings.current = {
                ...savedSettings.current,
                ...Object.fromEntries(changed)
            };
        } finally {
            setSaving(false);
        }
    }, [settings]);

    useEffect(() => {
        if (!loaded.current) {
            return;
        }

        const timeout = window.setTimeout(() => {
            void save();
        }, 500);

        return () => {
            window.clearTimeout(timeout);
        };
    }, [settings, save]);

    return {
        settings,
        setSettings,
        loading,
        saving,
        save,
        reload: load
    };
}
