// src/components/CustomOverlay/CustomOverlayCodePanel.tsx

"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";

import CodeTabsEditor, { type CodeSources, type CodeTab } from "@/components/CustomOverlay/CodeTabsEditor";
import CustomModeSwitch from "@/components/CustomOverlay/CustomModeSwitch";
import PanelPage from "@/components/Panel/PanelPage";

import type { OverlaySettingsState } from "@/hooks/useOverlaySettings";

import type { CustomCodeOverlaySettings } from "@/shared/models/CustomCodeOverlaySettings";

interface Props {
    title: string;
    icon: LucideIcon;
    source: OverlaySettingsState<CustomCodeOverlaySettings>;
}

/**
 * Panel de los overlays basados únicamente en código personalizado.
 *
 * El código se edita en local y solo se guarda al perder el foco
 * o al pulsar el botón de guardar, para no guardar en cada tecla.
 */
export default function CustomOverlayCodePanel({ title, icon, source }: Readonly<Props>) {
    const { settings, loading, saving, change } = source;

    const [sources, setSources] = useState<CodeSources>({ html: "", css: "", js: "" });

    useEffect(() => {
        if (!loading) {
            setSources({ html: settings.html, css: settings.css, js: settings.js });
        }
    }, [loading]);

    function save(tab: CodeTab) {
        if (sources[tab] !== settings[tab]) {
            change(tab, sources[tab]);
        }
    }

    return (
        <PanelPage
            icon={icon}
            title={title}
            saving={saving}
            loading={loading}
            loadingMessage="Cargando el editor..."
            className="panel--editor"
        >
            <CustomModeSwitch
                checked={settings.customOverlay}
                onChange={enabled => change("customOverlay", enabled)}
            />

            <CodeTabsEditor
                label={`Código de ${title}`}
                sources={sources}
                saveOnBlur
                onChange={(tab, value) => setSources(current => ({ ...current, [tab]: value }))}
                onSave={save}
            />
        </PanelPage>
    );
}
