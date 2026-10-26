// src/app/(config)/custom/[type]/page.tsx

"use client";

import { Code2, Palette } from "lucide-react";
import { useParams } from "next/navigation";
import { type ReactNode, useState } from "react";

import CodeTabsEditor, { type CodeSources } from "@/components/CustomOverlay/CodeTabsEditor";
import CustomModeSwitch from "@/components/CustomOverlay/CustomModeSwitch";
import { PanelField } from "@/components/Panel/Fields";
import PanelPage from "@/components/Panel/PanelPage";
import Select from "@/components/ui/Select";

import useAlertVariant from "@/hooks/useAlertVariant";
import useSettings from "@/hooks/useSettings";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";

import { getAlerts } from "@/shared/alerts/AlertRegistry";
import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";
import { Platform } from "@/shared/platform/Platform";

const PLATFORMS = [Platform.Twitch, Platform.Kick, Platform.YouTube];

interface EditorProps {
    title: string;
    saving: boolean;
    loading: boolean;
    description: string;
    dataHelp: string;
    custom: CustomOverlaySettings;
    onChange: (custom: CustomOverlaySettings) => void;
    /** Identifica el código que se edita: al cambiar, se descarta el borrador sin guardar. */
    editorKey?: string;
    selectors?: ReactNode;
}

function CustomEditor({
    title,
    saving,
    loading,
    description,
    dataHelp,
    custom,
    onChange,
    editorKey,
    selectors
}: Readonly<EditorProps>) {
    return (
        <PanelPage
            icon={Code2}
            title={title}
            saving={saving}
            loading={loading}
            loadingMessage="Cargando el editor..."
            className="panel--editor"
        >
            {selectors && <div className="panel-row">{selectors}</div>}

            <div className="panel-callout">
                <span className="panel-callout__icon">
                    <Code2 size={18} />
                </span>

                <div>
                    <strong>{description}</strong>
                    <span>
                        El HTML acepta variables como <code>{"{{title}}"}</code> y <code>{"{{user.displayName}}"}</code>. El
                        JavaScript recibe <code>container</code> y <code>data</code>. {dataHelp}
                    </span>
                </div>
            </div>

            <CustomModeSwitch
                checked={custom.isCustom}
                onChange={isCustom => onChange({ ...custom, isCustom })}
            />

            <CodeTabsEditor
                key={editorKey}
                sources={custom}
                onSave={(sources: CodeSources) => onChange({ ...custom, ...sources })}
            />

            <div className="panel-callout panel-callout--muted">
                <Palette size={16} />

                <span>
                    El código se guarda con el botón Guardar o con Ctrl+S. Desactiva el diseño personalizado para volver al
                    diseño del editor visual.
                </span>
            </div>
        </PanelPage>
    );
}

function AlertsCustomEditor() {
    const { settings, setSettings, loading, saving } = useSettings();

    const [platform, setPlatform] = useState<Platform>(Platform.Twitch);
    const [alertId, setAlertId] = useState<string>(getAlerts(Platform.Twitch)[0]?.id ?? "follow");
    const [variantId, setVariantId] = useState("default");

    const alerts = getAlerts(platform);
    const selectedAlert = alerts.find(alert => alert.id === alertId) ?? alerts[0];

    const { variant, variants, update } = useAlertVariant({
        platform,
        alertType: (selectedAlert?.id ?? "follow") as StreamElementsEventType,
        variantId,
        settings,
        setSettings
    });

    function changePlatform(nextPlatform: Platform) {
        setPlatform(nextPlatform);
        setAlertId(getAlerts(nextPlatform)[0]?.id ?? "follow");
        setVariantId("default");
    }

    return (
        <CustomEditor
            title="Código personalizado · Alertas"
            saving={saving}
            loading={loading}
            description={`Diseño personalizado para ${selectedAlert?.title ?? "alerta"} de ${platform}.`}
            dataHelp="Los datos del evento están disponibles como propiedades de data."
            custom={variant.custom}
            onChange={custom => update({ custom })}
            editorKey={`${platform}:${selectedAlert?.id}:${variantId}`}
            selectors={
                <>
                    <PanelField label="Plataforma">
                        <Select
                            value={platform}
                            options={PLATFORMS.map(item => ({ value: item, label: item }))}
                            onChange={value => changePlatform(value as Platform)}
                        />
                    </PanelField>

                    <PanelField label="Tipo de alerta">
                        <Select
                            value={selectedAlert?.id ?? ""}
                            options={alerts.map(alert => ({ value: alert.id, label: alert.title }))}
                            onChange={value => {
                                setAlertId(value);
                                setVariantId("default");
                            }}
                        />
                    </PanelField>

                    <PanelField label="Variante">
                        <Select
                            value={variantId}
                            options={variants.map(item => ({
                                value: item.id,
                                label: item.id === "default" ? "Predeterminada" : item.id
                            }))}
                            onChange={setVariantId}
                        />
                    </PanelField>
                </>
            }
        />
    );
}

function SocialMediaCustomEditor() {
    const { settings, loading, saving, patch } = useOverlaySettingsOf("social-media", { broadcast: true });

    return (
        <CustomEditor
            title="Código personalizado · Redes sociales"
            saving={saving}
            loading={loading}
            description="Diseño personalizado para el overlay de redes sociales."
            dataHelp="data contiene title, subtitle e icon para la red activa."
            custom={settings.custom}
            onChange={custom => patch("custom", custom)}
        />
    );
}

export default function CustomOverlayPage() {
    const { type } = useParams<{ type: string }>();

    if (type === "alerts") return <AlertsCustomEditor />;
    if (type === "social-media") return <SocialMediaCustomEditor />;

    return (
        <main className="panel">
            <p className="panel__empty">Tipo de overlay personalizado no compatible.</p>
        </main>
    );
}
