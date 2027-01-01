// src/routes/(config)/custom/[type]/page.tsx

import { t } from "@wavyn/core/i18n";
import { Code2, Layers, Palette, Split } from "lucide-react";
import { useParams, useSearchParams } from "react-router";
import { siKick, siTwitch, siYoutube } from "simple-icons";
import { type CSSProperties, type ReactNode, useState } from "react";

import CodePrompt from "@/components/CustomOverlay/CodePrompt";
import CodeTabsEditor, { type CodeSources } from "@/components/CustomOverlay/CodeTabsEditor";
import CustomDesignField from "@/components/CustomOverlay/CustomDesignField";
import NotFoundPage from "@/components/Layout/NotFoundPage";
import { PanelField } from "@wavyn/core/components/Panel/Fields";
import { PlatformIcon } from "@wavyn/core/components/Panel/PlatformTitle";
import PanelPage from "@/components/Panel/PanelPage";
import Select from "@wavyn/core/components/ui/Select";

import useAlertVariant from "@/hooks/useAlertVariant";
import useSettings from "@/hooks/useSettings";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";

import { getDesigns, saveDesignCode } from "@/shared/models/customDesigns";
import { getAlerts } from "@/shared/alerts/AlertRegistry";
import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";
import {
    getTimerCustom,
    getTimerKindName,
    readTimersSettings,
    TIMER_DESIGN_TYPES,
    type TimerDesignType
} from "@/shared/models/TimersSettings";
import { getAlertPrompt, getChatPrompt, getLivePrompt, getSocialMediaPrompt, getTimerPrompt } from "@/lib/customCodePrompt";
import { eventTypeColor, eventTypeIcon } from "@/lib/eventIcons";
import { TIMER_ICONS } from "@/lib/selectIcons";
import { TUTORIALS } from "@/lib/tutorials";
import { Platform, PLATFORM_LABELS } from "@wavyn/core/shared/Platform";

/** Cada plataforma con su icono, de su color, y su nombre. */
const PLATFORM_OPTIONS = [
    { platform: Platform.Twitch, color: siTwitch.hex },
    { platform: Platform.Kick, color: siKick.hex },
    { platform: Platform.YouTube, color: siYoutube.hex }
].map(({ platform, color }) => ({
    value: platform,
    label: PLATFORM_LABELS[platform],
    icon: ({ size, className, style }: { size?: number; className?: string; style?: CSSProperties }) => (
        <span
            className={className}
            style={{ display: "inline-flex", ...style }}
        >
            <PlatformIcon
                platform={platform}
                size={size}
            />
        </span>
    ),
    iconColor: `#${color}`
}));

interface EditorProps {
    title: string;
    saving: boolean;
    loading: boolean;
    description: string;
    /** Lo que se le explica a una IA para que escriba el código (src/lib/customCodePrompt.ts). */
    prompt: string;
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
    prompt,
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

            <CodePrompt
                prompt={prompt}
                description={description}
            />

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
            description={t("app.type.customDesignForOn", {
                value: selectedAlert?.title ?? "",
                platform: PLATFORM_LABELS[platform]
            })}
            prompt={getAlertPrompt(platform, selectedAlert?.id ?? "follow", selectedAlert?.title ?? "")}
            custom={variant.custom}
            onChange={custom => update({ custom })}
            editorKey={`${platform}:${selectedAlert?.id}:${variantId}`}
            selectors={
                <>
                    <PanelField label={t("moderationModals.platform")}>
                        <Select
                            value={platform}
                            options={PLATFORM_OPTIONS}
                            onChange={changePlatform}
                        />
                    </PanelField>

                    <PanelField label={t("app.alerts.alertType")}>
                        <Select
                            value={selectedAlert?.id ?? ""}
                            options={alerts.map(alert => ({
                                value: alert.id,
                                label: alert.title,
                                icon: eventTypeIcon(alert.id),
                                iconColor: eventTypeColor(alert.id)
                            }))}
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
                                label: item.id === "default" ? t("app.settingVariantField.default") : item.id,
                                icon: item.id === "default" ? Layers : Split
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
            prompt={getSocialMediaPrompt()}
            custom={settings.custom}
            onChange={custom => patch("custom", custom)}
        />
    );
}

/** Los diseños son de cada tipo de temporizador (los extensibles tienen dos overlays); `?type=`, el que se abre. */
function TimersCustomEditor() {
    const { settings, loading, saving, setSettings } = useOverlaySettingsOf("timers", { broadcast: true });
    const [params, setParams] = useSearchParams();

    const type = TIMER_DESIGN_TYPES.find(item => item === params.get("type")) ?? TIMER_DESIGN_TYPES[0];

    function getName(item: TimerDesignType) {
        if (item === "elapsed") return `${getTimerKindName("extensible")} · ${t("app.timers.elapsedTime")}`;
        if (item === "extensible") return `${getTimerKindName(item)} · ${t("app.timers.remainingTime")}`;

        return getTimerKindName(item);
    }

    return (
        <CustomEditor
            title={t("app.type.customCode", { title: t("app.overlayRegistry.timers") })}
            saving={saving}
            loading={loading}
            description={t("app.type.customDesignForTheTimers", { kind: getName(type) })}
            prompt={getTimerPrompt(type, getName(type))}
            custom={getTimerCustom(readTimersSettings(settings), type)}
            onChange={custom =>
                setSettings(saved => {
                    const current = readTimersSettings(saved);

                    return { ...current, custom: { ...current.custom, [type]: custom } };
                })
            }
            editorKey={type}
            selectors={
                <PanelField label={t("app.type.timerKind")}>
                    <Select
                        label={t("app.type.timerKind")}
                        value={type}
                        options={TIMER_DESIGN_TYPES.map(item => ({
                            value: item,
                            label: getName(item),
                            icon: TIMER_ICONS[item]
                        }))}
                        onChange={value => setParams({ type: value }, { replace: true })}
                    />
                </PanelField>
            }
        />
    );
}

/** Overlays con el código en sus ajustes (`custom`): el editor de cada uno y su prompt. */
const OVERLAY_EDITORS = {
    event: {
        get title() {
            return t("app.overlayRegistry.event");
        },
        getPrompt: () => getLivePrompt("event")
    },
    polls: {
        get title() {
            return t("pollsSection.polls");
        },
        getPrompt: () => getLivePrompt("polls")
    },
    predictions: {
        get title() {
            return t("pollsSection.predictions");
        },
        getPrompt: () => getLivePrompt("predictions")
    },
    chat: {
        title: "Chat",
        getPrompt: () => getChatPrompt("chat")
    },
    "wa-chat": {
        title: "WA Chat",
        getPrompt: () => getChatPrompt("wa-chat")
    },
    "lineal-chat": {
        title: "Lineal Chat",
        getPrompt: () => getChatPrompt("lineal-chat")
    },
    "vertical-chat": {
        title: "Chat (Vertical)",
        getPrompt: () => getChatPrompt("vertical-chat")
    }
} as const;

type OverlayEditorId = keyof typeof OVERLAY_EDITORS;

function OverlayCustomEditor({ overlay }: Readonly<{ overlay: OverlayEditorId }>) {
    const { settings, loading, saving, patch } = useOverlaySettingsOf(overlay, { broadcast: true });
    const { title, getPrompt } = OVERLAY_EDITORS[overlay];

    return (
        <CustomEditor
            title={t("app.type.customCode", { title })}
            saving={saving}
            loading={loading}
            description={t("app.type.customDesignForTheOverlay", { title })}
            prompt={getPrompt()}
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
