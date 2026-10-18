"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { Code2, House, Palette, Save } from "lucide-react";
import Link from "next/link";

import CodeEditor from "@/components/CodeEditor/CodeEditor";
import AutosaveStatus, { type AutosaveStatusType } from "@/components/Autosave/AutosaveStatus";
import Loading from "@/components/Panel/Loading";
import useAlertVariant from "@/hooks/useAlertVariant";
import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useSettings from "@/hooks/useSettings";
import useSocialMediaSettings from "@/hooks/useSocialMediaSettings";
import { getAlerts } from "@/shared/alerts/AlertRegistry";
import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";
import type StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import { Platform } from "@/shared/platform/Platform";

type CustomType = "alerts" | "social-media";
type CodeTab = "html" | "css" | "js";

function CustomSourceFields({
    custom,
    onChange,
    onSave
}: Readonly<{
    custom: CustomOverlaySettings;
    onChange: (custom: CustomOverlaySettings) => void;
    onSave: () => void;
}>) {
    const [tab, setTab] = useState<CodeTab>("html");

    const config: Record<CodeTab, { language: "html" | "css" | "javascript"; value: string }> = {
        html: { language: "html", value: custom.html },
        css: { language: "css", value: custom.css },
        js: { language: "javascript", value: custom.js }
    };

    function updateCode(value: string) {
        onChange({ ...custom, [tab]: value });
    }

    return (
        <div className="custom-code-fields">
            <div className="custom-code-fields__tabs" role="tablist" aria-label="Código personalizado">
                {(["html", "css", "js"] as CodeTab[]).map(item => (
                    <button
                        key={item}
                        type="button"
                        role="tab"
                        aria-selected={tab === item}
                        className={tab === item ? "custom-code-fields__tab custom-code-fields__tab--active" : "custom-code-fields__tab"}
                        onClick={() => setTab(item)}
                    >
                        {item.toUpperCase()}
                    </button>
                ))}
            </div>
            <div className="custom-code-fields__editor">
                <CodeEditor value={config[tab].value} language={config[tab].language} onChange={updateCode} />
                <button type="button" className="overlay-custom-editor__save" onClick={onSave} title="Guardar código" aria-label="Guardar código">
                    <Save size={16} />
                </button>
            </div>
        </div>
    );
}

function CustomEditorHeader({ title, status }: Readonly<{ title: string; status: AutosaveStatusType }>) {
    return (
        <header className="custom-editor__header">
            <div className="custom-editor__heading">
                <Link href="/" className="custom-editor__home" aria-label="Volver al inicio">
                    <House size={16} />
                </Link>
                <div>
                    <span className="custom-editor__eyebrow">Personalización avanzada</span>
                    <h1>{title}</h1>
                </div>
            </div>
            <div className="custom-editor__save-status">
                <AutosaveStatus status={status} />
                <span className="custom-editor__save-state">Guardado automáticamente</span>
            </div>
        </header>
    );
}

function CustomEditorBody({
    custom,
    onChange,
    onSave,
    description,
    dataHelp
}: Readonly<{
    custom: CustomOverlaySettings;
    onChange: (custom: CustomOverlaySettings) => void;
    onSave: () => void;
    description: string;
    dataHelp: string;
}>) {
    return (
            <section className="custom-editor__body">
                <div className="custom-editor__intro">
                    <div className="custom-editor__intro-icon"><Code2 size={20} /></div>
                    <div>
                        <h2>{description}</h2>
                        <p>El HTML acepta variables como <code>{"{{title}}"}</code> y <code>{"{{user.displayName}}"}</code>. El JavaScript recibe <code>container</code> y <code>data</code>. {dataHelp}</p>
                    </div>
                </div>

                <div className="custom-editor__mode">
                    <div>
                        <strong>Usar diseño personalizado</strong>
                        <span>Al activarlo, este código reemplaza el diseño visual predeterminado.</span>
                    </div>
                    <label className="custom-editor__switch">
                        <input
                            type="checkbox"
                            checked={custom.isCustom}
                            onChange={event => onChange({ ...custom, isCustom: event.target.checked })}
                        />
                        <span className="custom-editor__switch-track" />
                    </label>
                </div>

                <CustomSourceFields custom={custom} onChange={onChange} onSave={onSave} />

                <div className="custom-editor__tip">
                    <Palette size={16} />
                    <span>Los cambios se guardan automáticamente. Desactiva el diseño personalizado para volver al diseño del editor visual.</span>
                </div>
            </section>
    );
}

function AlertsCustomEditor() {
    const { settings, setSettings, loading, saving, save } = useSettings();
    const [platform, setPlatform] = useState<Platform>(Platform.Twitch);
    const [alertId, setAlertId] = useState<string>(getAlerts(Platform.Twitch)[0]?.id ?? "follow");
    const [variantId, setVariantId] = useState("default");
    const alerts = getAlerts(platform);
    const selectedAlert = alerts.find(alert => alert.id === alertId) ?? alerts[0];
    const alertType = (selectedAlert?.id ?? "follow") as StreamElementsEventType;
    const { variant, variants, update } = useAlertVariant({
        platform,
        alertType,
        variantId,
        settings,
        setSettings
    });
    const custom = variant.custom;
    const saveStatus = useAutosaveStatus(saving);

    function changePlatform(nextPlatform: Platform) {
        setPlatform(nextPlatform);
        setAlertId(getAlerts(nextPlatform)[0]?.id ?? "follow");
        setVariantId("default");
    }

    if (loading) return <main className="custom-editor"><Loading message="Cargando configuración…" /></main>;

    return (
        <main className="custom-editor">
            <CustomEditorHeader title="Código personalizado · Alertas" status={saveStatus} />
            <section className="custom-editor__content">
                <div className="custom-editor__selectors">
                    <label><span>Plataforma</span><select value={platform} onChange={event => changePlatform(event.target.value as Platform)}>
                        {[Platform.Twitch, Platform.Kick, Platform.YouTube].map(item => <option key={item} value={item}>{item}</option>)}
                    </select></label>
                    <label><span>Tipo de alerta</span><select value={selectedAlert?.id ?? ""} onChange={event => { setAlertId(event.target.value); setVariantId("default"); }}>
                        {alerts.map(alert => <option key={alert.id} value={alert.id}>{alert.title}</option>)}
                    </select></label>
                    <label><span>Variante</span><select value={variantId} onChange={event => setVariantId(event.target.value)}>
                        {variants.map(item => <option key={item.id} value={item.id}>{item.id === "default" ? "Predeterminada" : item.id}</option>)}
                    </select></label>
                </div>
                <CustomEditorBody
                    description={`Diseño personalizado para ${selectedAlert?.title ?? "alerta"} de ${platform}.`}
                    dataHelp="Los datos del evento están disponibles como propiedades de data."
                    custom={custom}
                    onChange={next => update({ custom: next })}
                    onSave={() => { void save().catch(error => console.error("Error guardando el cÃ³digo de alertas:", error)); }}
                />
            </section>
        </main>
    );
}

function SocialMediaCustomEditor() {
    const { settings, setSettings, loading, saving } = useSocialMediaSettings();
    const saveStatus = useAutosaveStatus(saving);
    const custom = settings.custom;

    function updateCustom(next: CustomOverlaySettings) {
        setSettings(current => ({ ...current, custom: next }));
    }

    async function saveCustomNow() {
        const response = await fetch("/api/social-media", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...settings, custom })
        });

        if (!response.ok) throw new Error("No se pudo guardar el código personalizado.");
    }

    if (loading) return <main className="custom-editor"><Loading message="Cargando configuración…" /></main>;

    return (
        <main className="custom-editor">
            <CustomEditorHeader title="Código personalizado · Redes sociales" status={saveStatus} />
            <section className="custom-editor__content">
                <CustomEditorBody
                    description="Diseño personalizado para el overlay de redes sociales."
                    dataHelp="data contiene title, subtitle e icon para la red activa."
                    custom={custom}
                    onChange={updateCustom}
                    onSave={() => { void saveCustomNow().catch(error => console.error("Error guardando el cÃ³digo de redes sociales:", error)); }}
                />
            </section>
        </main>
    );
}

export default function CustomOverlayPage() {
    const params = useParams<{ type: string }>();
    const type = params.type as CustomType;

    if (type === "alerts") return <AlertsCustomEditor />;
    if (type === "social-media") return <SocialMediaCustomEditor />;

    return <main className="custom-editor"><p>Tipo de overlay personalizado no compatible.</p></main>;
}

