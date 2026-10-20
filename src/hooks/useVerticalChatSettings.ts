"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS, type VerticalChatOverlaySettings } from "@/shared/models/VerticalChatOverlaySettings";

export default function useVerticalChatSettings(options: { onSaved?: (settings: VerticalChatOverlaySettings) => void } = {}) {
    const [settings, setSettings] = useState(DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const optionsRef = useRef(options);
    const loaded = useRef(false);
    const skipNextSave = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => { optionsRef.current = options; }, [options]);
    useEffect(() => {
        void fetch("/api/vertical-chat/settings", { cache: "no-store" }).then(r => r.json()).then(data => {
            skipNextSave.current = true;
            setSettings(data); loaded.current = true;
        }).catch(error => console.error("Error cargando Vertical Chat:", error)).finally(() => setLoading(false));
        return () => { if (timer.current) clearTimeout(timer.current); };
    }, []);
    useEffect(() => {
        if (!loaded.current || loading) return;
        if (skipNextSave.current) { skipNextSave.current = false; return; }
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(async () => {
            setSaving(true);
            try {
                const response = await fetch("/api/vertical-chat/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
                if (!response.ok) throw new Error("No se pudo guardar Vertical Chat");
                optionsRef.current.onSaved?.((await response.json()).settings);
            } catch (error) { console.error("Error guardando Vertical Chat:", error); }
            finally { setSaving(false); }
        }, 500);
        return () => { if (timer.current) clearTimeout(timer.current); };
    }, [settings, loading]);
    const updateFromServer = useCallback((value: VerticalChatOverlaySettings) => { if (timer.current) clearTimeout(timer.current); skipNextSave.current = true; setSettings(value); }, []);
    return { settings, setSettings, loading, saving, updateFromServer };
}
