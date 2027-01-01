// src/components/CustomOverlay/CustomOverlayCodePanel.tsx

import { type LucideIcon, Palette } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import CodePrompt from "@/components/CustomOverlay/CodePrompt";
import CodeTabsEditor, { type CodeSources } from "@/components/CustomOverlay/CodeTabsEditor";
import CustomDesignField from "@/components/CustomOverlay/CustomDesignField";
import PanelPage from "@/components/Panel/PanelPage";

import type { OverlaySettingsState } from "@/hooks/useOverlaySettings";

import { type CustomDesignsChange, getDesigns, saveDesignCode } from "@/shared/models/customDesigns";
import type { CustomCodeOverlaySettings } from "@/shared/models/CustomCodeOverlaySettings";
import { getStaticPrompt } from "@/lib/customCodePrompt";
import { TUTORIALS } from "@/lib/tutorials";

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
    const { settings, loading, saving, setSettings } = source;

    const apply = (values: CustomDesignsChange, customOverlay: boolean) =>
        setSettings(current => ({ ...current, ...values, customOverlay }));

    return (
        <PanelPage
            icon={icon}
            title={title}
            saving={saving}
            loading={loading}
            loadingMessage={t("app.customOverlayCodePanel.loadingTheEditor")}
            className="panel--editor"
            tutorial={TUTORIALS.code}
        >
            <CodePrompt prompt={getStaticPrompt(title)} />

            <CustomDesignField
                custom={settings}
                enabled={settings.customOverlay}
                onChange={apply}
            />

            {settings.customOverlay ? (
                <CodeTabsEditor
                    key={getDesigns(settings).current.id}
                    label={t("app.customOverlayCodePanel.code", { title })}
                    sources={{ html: settings.html, css: settings.css, js: settings.js }}
                    onSave={(sources: CodeSources) => apply(saveDesignCode(settings, sources), true)}
                />
            ) : (
                <div className="panel-callout panel-callout--muted">
                    <Palette size={16} />

                    <span>{t("app.customDesigns.standardInUse")}</span>
                </div>
            )}
        </PanelPage>
    );
}
