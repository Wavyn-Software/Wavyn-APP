// src/hooks/useSettings.ts
"use client";

import { useEffect, useState } from "react";

export default function useSettings() {
    const [settings, setSettings] = useState<Record<string, string>>({});

    const [loading, setLoading] = useState(true);

    useEffect(() => {
        void load();
    }, []);

    async function load() {
        try {
            const response = await fetch("/api/settings");

            const rows = await response.json();

            const values: Record<string, string> = {};

            for (const row of rows) {
                values[row.key] = row.value;
            }

            setSettings(values);
        } finally {
            setLoading(false);
        }
    }

    async function save() {
        for (const [key, value] of Object.entries(settings)) {
            await fetch("/api/settings", {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    key,
                    value
                })
            });
        }
    }

    return {
        settings,
        setSettings,
        save,
        loading
    };
}
