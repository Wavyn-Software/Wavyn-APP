// src/components/CustomOverlay/CustomOverlayCodePanel.tsx

import type { LucideIcon } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import CodeTabsEditor, { type CodeSources } from "@/components/CustomOverlay/CodeTabsEditor";
import CustomDesignField from "@/components/CustomOverlay/CustomDesignField";
import CustomModeSwitch from "@/components/CustomOverlay/CustomModeSwitch";
import PanelPage from "@/components/Panel/PanelPage";

import type { OverlaySettingsState } from "@/hooks/useOverlaySettings";

import { type CustomDesignsChange, getDesigns, saveDesignCode } from "@/shared/models/customDesigns";
import type { CustomCodeOverlaySettings } from "@/shared/models/CustomCodeOverlaySettings";

interface Props {
    title: string;
    icon: LucideIcon;
    source: OverlaySettingsState<CustomCodeOverlaySettings>;
}

/**
 * Panel de los overlays basados únicamente en código personalizado.
 *
 * El código se edita en local y solo se guarda con el botón
 * de guardar o con Ctrl+S (ver `CodeTabsEditor`).
 */
export default function CustomOverlayCodePanel({ title, icon, source }: Readonly<Props>) {
    const { settings, loading, saving, change, setSettings } = source;

    const apply = (values: CustomDesignsChange) => setSettings(current => ({ ...current, ...values }));

    return (
        <PanelPage
            icon={icon}
            title={title}
            saving={saving}
            loading={loading}
            loadingMessage={t("app.customOverlayCodePanel.loadingTheEditor")}
            className="panel--editor"
        >
            <CustomModeSwitch
                checked={settings.customOverlay}
                onChange={enabled => change("customOverlay", enabled)}
            />

            <CustomDesignField
                custom={settings}
                onChange={apply}
            />

            <CodeTabsEditor
                key={getDesigns(settings).current.id}
                label={t("app.customOverlayCodePanel.code", { title })}
                sources={{ html: settings.html, css: settings.css, js: settings.js }}
                onSave={(sources: CodeSources) => apply(saveDesignCode(settings, sources))}
            />
        </PanelPage>
    );
}
