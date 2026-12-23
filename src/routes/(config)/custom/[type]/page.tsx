// src/routes/(config)/custom/[type]/page.tsx

import { Code2, Palette } from "lucide-react";
import { useParams } from "react-router";
import { type ReactNode, useState } from "react";

import CodeTabsEditor, { type CodeSources } from "@/components/CustomOverlay/CodeTabsEditor";
import CustomModeSwitch from "@/components/CustomOverlay/CustomModeSwitch";
import NotFoundPage from "@/components/Layout/NotFoundPage";
import { PanelField } from "@wavyn/core/components/Panel/Fields";
import PanelPage from "@/components/Panel/PanelPage";
import Select from "@wavyn/core/components/ui/Select";

import useAlertVariant from "@/hooks/useAlertVariant";
import useSettings from "@/hooks/useSettings";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";

import { getAlerts } from "@/shared/alerts/AlertRegistry";
import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";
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
                    El código se guarda con el botón Guardar o con Ctrl+S. Desactiva el diseño personalizado para volver al diseño
                    del editor visual.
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

/** Overlays con el código en sus ajustes (`custom`): el editor de cada uno y qué datos recibe. */
const OVERLAY_EDITORS = {
    event: {
        title: "Evento",
        dataHelp:
            'data contiene title, subtitle, hashtag, imageUrl, date, dateText, time y countdown (days, hours, minutes, seconds, finished y text). La cuenta atrás cambia cada segundo: pon data-field="countdown.text" en un elemento para que se actualice solo, o escucha el evento wavyn:data en container.'
    },
    polls: {
        title: "Encuestas",
        dataHelp:
            'data.poll contiene title, phase ("live" o "ended"), resultsHidden, total, timeText, ended y choices (id, title, votes, percent y winner, ya en el orden elegido); es null cuando no se muestra, y con los votos ocultos sus cifras son null. Los votos cambian solos: usa data-field="poll.timeText" o escucha el evento wavyn:data en container para repintar.'
    },
    predictions: {
        title: "Predicciones",
        dataHelp:
            'data.prediction contiene title, phase ("live", "locked", "resolved" o "canceled"), resultsHidden, total, statusText, winner y outcomes (title, points, users, percent, colorHex y winner, ya en el orden elegido); es null cuando no se muestra, y con lo apostado oculto sus cifras son null. Lo apostado cambia solo: usa data-field="prediction.statusText" o escucha el evento wavyn:data en container para repintar.'
    },
    chat: {
        title: "Chat",
        dataHelp:
            "Cada mensaje es una copia del HTML con sus datos: user.displayName, user.color, platform, text, time, isModerator, isSubscriber e isBroadcaster. {{{messageHtml}}} pone el mensaje con sus emotes y {{{badgesHtml}}}, las insignias. El CSS se aplica una vez a todos los mensajes."
    },
    "wa-chat": {
        title: "WA Chat",
        dataHelp:
            "Cada mensaje es una copia del HTML con sus datos: user.displayName, user.color, platform, text, time, isModerator, isSubscriber e isBroadcaster. {{{messageHtml}}} pone el mensaje con sus emotes y {{{badgesHtml}}}, las insignias. El CSS se aplica una vez a todos los mensajes."
    },
    "lineal-chat": {
        title: "Lineal Chat",
        dataHelp:
            "Cada mensaje es una copia del HTML con sus datos: user.displayName, user.color, platform, text, time, isModerator, isSubscriber e isBroadcaster. {{{messageHtml}}} pone el mensaje con sus emotes y {{{badgesHtml}}}, las insignias. El CSS se aplica una vez a todos los mensajes."
    },
    "vertical-chat": {
        title: "Chat (Vertical)",
        dataHelp:
            "Cada mensaje es una copia del HTML con sus datos: user.displayName, user.color, platform, text, time, isModerator, isSubscriber e isBroadcaster. {{{messageHtml}}} pone el mensaje con sus emotes y {{{badgesHtml}}}, las insignias. El CSS se aplica una vez a todos los mensajes."
    }
} as const;

type OverlayEditorId = keyof typeof OVERLAY_EDITORS;

function OverlayCustomEditor({ overlay }: Readonly<{ overlay: OverlayEditorId }>) {
    const { settings, loading, saving, patch } = useOverlaySettingsOf(overlay, { broadcast: true });
    const { title, dataHelp } = OVERLAY_EDITORS[overlay];

    return (
        <CustomEditor
            title={`Código personalizado · ${title}`}
            saving={saving}
            loading={loading}
            description={`Diseño personalizado para el overlay de ${title}.`}
            dataHelp={dataHelp}
            custom={settings.custom}
            onChange={custom => patch("custom", custom)}
        />
    );
}

export default function CustomOverlayPage() {
    const { type } = useParams<{ type: string }>();

    if (type === "alerts") return <AlertsCustomEditor />;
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
