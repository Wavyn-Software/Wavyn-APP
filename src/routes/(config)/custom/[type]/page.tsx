// src/routes/(config)/custom/[type]/page.tsx

import { t } from "@wavyn/core/i18n";
import { Code2, Palette } from "lucide-react";
import { useParams, useSearchParams } from "react-router";
import { type ReactNode, useState } from "react";

import CodeTabsEditor, { type CodeSources } from "@/components/CustomOverlay/CodeTabsEditor";
import CustomDesignField from "@/components/CustomOverlay/CustomDesignField";
import NotFoundPage from "@/components/Layout/NotFoundPage";
import { PanelField } from "@wavyn/core/components/Panel/Fields";
import PanelPage from "@/components/Panel/PanelPage";
import Select from "@wavyn/core/components/ui/Select";

import useAlertVariant from "@/hooks/useAlertVariant";
import useSettings from "@/hooks/useSettings";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";

import { getDesigns, saveDesignCode } from "@/shared/models/customDesigns";
import { getAlerts } from "@/shared/alerts/AlertRegistry";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";
import { readTimer, type Timer } from "@/shared/models/TimersSettings";
import { TUTORIALS } from "@/lib/tutorials";
import { Platform } from "@wavyn/core/shared/Platform";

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
            loadingMessage={t("app.customOverlayCodePanel.loadingTheEditor")}
            className="panel--editor"
            tutorial={TUTORIALS.code}
        >
            {selectors && <div className="panel-row">{selectors}</div>}

            <div
                className="panel-callout"
                data-tutorial="data"
            >
                <span className="panel-callout__icon">
                    <Code2 size={18} />
                </span>

                <div>
                    <strong>{description}</strong>
                    <span>
                        {t("app.customEditor.htmlAccepts")} <code>{"{{title}}"}</code> {t("app.customEditor.and")}{" "}
                        <code>{"{{user.displayName}}"}</code>. {t("app.customEditor.jsReceives")} <code>container</code>{" "}
                        {t("app.customEditor.and")} <code>data</code>. {dataHelp}
                    </span>
                </div>
            </div>

            <CustomDesignField
                custom={custom}
                enabled={custom.isCustom}
                onChange={(change, isCustom) => onChange({ ...custom, ...change, isCustom })}
            />

            {custom.isCustom && (
                <CodeTabsEditor
                    key={`${editorKey ?? ""}:${getDesigns(custom).current.id}`}
                    sources={custom}
                    onSave={(sources: CodeSources) => onChange({ ...custom, ...saveDesignCode(custom, sources) })}
                />
            )}

            <div className="panel-callout panel-callout--muted">
                <Palette size={16} />

                <span>{custom.isCustom ? t("app.type.theCodeIsSavedWithThe") : t("app.customDesigns.standardInUse")}</span>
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
            title={t("app.type.customCodeAlerts")}
            saving={saving}
            loading={loading}
            description={t("app.type.customDesignForOn", { value: selectedAlert?.title ?? "", platform })}
            dataHelp={t("app.type.theEventDataIsAvailableAs")}
            custom={variant.custom}
            onChange={custom => update({ custom })}
            editorKey={`${platform}:${selectedAlert?.id}:${variantId}`}
            selectors={
                <>
                    <PanelField label={t("moderationModals.platform")}>
                        <Select
                            value={platform}
                            options={PLATFORMS.map(item => ({ value: item, label: item }))}
                            onChange={value => changePlatform(value as Platform)}
                        />
                    </PanelField>

                    <PanelField label={t("app.alerts.alertType")}>
                        <Select
                            value={selectedAlert?.id ?? ""}
                            options={alerts.map(alert => ({ value: alert.id, label: alert.title }))}
                            onChange={value => {
                                setAlertId(value);
                                setVariantId("default");
                            }}
                        />
                    </PanelField>

                    <PanelField label={t("app.type.variant")}>
                        <Select
                            value={variantId}
                            options={variants.map(item => ({
                                value: item.id,
                                label: item.id === "default" ? t("app.settingVariantField.default") : item.id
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
            title={t("app.type.customCodeSocialMedia")}
            saving={saving}
            loading={loading}
            description={t("app.type.customDesignForTheSocialMedia")}
            dataHelp={t("app.type.dataContainsTitleSubtitleAndIcon")}
            custom={settings.custom}
            onChange={custom => patch("custom", custom)}
        />
    );
}

/** Cada temporizador tiene su diseño (los extensibles, dos); `?id=` y `&view=elapsed`, el que se abre desde su panel. */
function TimersCustomEditor() {
    const { settings, loading, saving, setSettings } = useOverlaySettingsOf("timers", { broadcast: true });
    const [params, setParams] = useSearchParams();

    const timers = settings.timers.map(readTimer);
    const timer = timers.find(item => item.id === params.get("id")) ?? timers[0];
    const elapsed = timer?.kind === "extensible" && params.get("view") === "elapsed";
    const view = elapsed ? timer.elapsed : timer;
    const title = t("app.overlayRegistry.timers");

    const options = timers.flatMap(({ id, kind, name }) =>
        kind === "extensible"
            ? [
                  { value: id, label: `${name} · ${t("app.timers.remainingTime")}` },
                  { value: `${id}&view=elapsed`, label: `${name} · ${t("app.timers.elapsedTime")}` }
              ]
            : [{ value: id, label: name }]
    );
    const selected = timer && (elapsed ? `${timer.id}&view=elapsed` : timer.id);

    function change(item: Timer, custom: CustomOverlaySettings): Timer {
        if (item.id !== timer?.id) return item;

        const current = readTimer(item);

        return elapsed ? { ...current, elapsed: { ...current.elapsed, custom } } : { ...current, custom };
    }

    return (
        <CustomEditor
            title={t("app.type.customCode", { title })}
            saving={saving}
            loading={loading}
            description={timer ? t("app.type.customDesignForTheOverlay", { title: timer.name }) : t("app.type.addATimerFirst")}
            dataHelp={t("app.type.dataContainsNameKindText")}
            custom={view?.custom ?? DEFAULT_CUSTOM_OVERLAY_SETTINGS}
            onChange={custom =>
                setSettings(current => ({
                    ...current,
                    timers: current.timers.map(item => change(item, custom))
                }))
            }
            editorKey={selected}
            selectors={
                selected && (
                    <PanelField label={t("app.type.timer")}>
                        <Select
                            value={selected}
                            options={options}
                            onChange={value => setParams(`id=${value}`, { replace: true })}
                        />
                    </PanelField>
                )
            }
        />
    );
}

/** Overlays con el código en sus ajustes (`custom`): el editor de cada uno y qué datos recibe. */
const OVERLAY_EDITORS = {
    event: {
        get title() {
            return t("app.overlayRegistry.event");
        },
        get dataHelp() {
            return t("app.type.dataContainsTitleSubtitleHashtagImageUrl");
        }
    },
    polls: {
        get title() {
            return t("pollsSection.polls");
        },
        get dataHelp() {
            return t("app.type.dataPollContainsTitlePhaseLive");
        }
    },
    predictions: {
        get title() {
            return t("pollsSection.predictions");
        },
        get dataHelp() {
            return t("app.type.dataPredictionContainsTitlePhaseLive");
        }
    },
    chat: {
        title: "Chat",
        get dataHelp() {
            return t("app.type.eachMessageIsACopyOf");
        }
    },
    "wa-chat": {
        title: "WA Chat",
        get dataHelp() {
            return t("app.type.eachMessageIsACopyOf");
        }
    },
    "lineal-chat": {
        title: "Lineal Chat",
        get dataHelp() {
            return t("app.type.eachMessageIsACopyOf");
        }
    },
    "vertical-chat": {
        title: "Chat (Vertical)",
        get dataHelp() {
            return t("app.type.eachMessageIsACopyOf");
        }
    }
} as const;

type OverlayEditorId = keyof typeof OVERLAY_EDITORS;

function OverlayCustomEditor({ overlay }: Readonly<{ overlay: OverlayEditorId }>) {
    const { settings, loading, saving, patch } = useOverlaySettingsOf(overlay, { broadcast: true });
    const { title, dataHelp } = OVERLAY_EDITORS[overlay];

    return (
        <CustomEditor
            title={t("app.type.customCode", { title })}
            saving={saving}
            loading={loading}
            description={t("app.type.customDesignForTheOverlay", { title })}
            dataHelp={dataHelp}
            custom={settings.custom}
            onChange={custom => patch("custom", custom)}
        />
    );
}

export default function CustomOverlayPage() {
    const { type } = useParams<{ type: string }>();

    if (type === "alerts") return <AlertsCustomEditor />;
    if (type === "timers") return <TimersCustomEditor />;
    if (type === "social-media") return <SocialMediaCustomEditor />;
    if (type && type in OVERLAY_EDITORS) {
        return (
            <OverlayCustomEditor
                key={type}
                overlay={type as OverlayEditorId}
            />
        );
    }

    return <NotFoundPage />;
}
