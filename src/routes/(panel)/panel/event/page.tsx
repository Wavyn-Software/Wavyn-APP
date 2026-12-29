// src/routes/(panel)/panel/event/page.tsx

import { CalendarClock, X } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import AssetSelector from "@/components/Assets/AssetSelector";
import { AlignmentField, PanelField, TextField, VisibilitySwitch } from "@wavyn/core/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";

import useEventCountdown from "@/hooks/useEventCountdown";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import useTooltip from "@wavyn/core/hooks/useTooltip";

import AssetType from "@/shared/models/AssetType";
import type { EventOverlaySettings } from "@/shared/models/EventOverlaySettings";

import { formatEventDate } from "@/lib/eventFormatters";
import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";
import { TUTORIALS } from "@/lib/tutorials";

type StyleKey = "titleStyle" | "subtitleStyle" | "dateStyle" | "timeStyle" | "countdownStyle" | "hashtagStyle";

const DATE_VARIABLES = ["{ds}", "{Ds}", "{DS}", "{d}", "{dd}", "{m}", "{mm}", "{mmm}", "{Mmm}", "{MMM}", "{aa}", "{aaaa}"];

/** Fecha de hoy en formato YYYY-MM-DD (hora local). */
function today() {
    const now = new Date();

    return `${now.getFullYear()}-${formatNumber(now.getMonth() + 1)}-${formatNumber(now.getDate())}`;
}

function formatNumber(value: number) {
    return String(value).padStart(2, "0");
}

export default function EventPanel() {
    const { settings, defaults, loading, saving, change, patch, bind } = useOverlaySettingsOf("event", {
        broadcast: true
    });

    const countdown = useEventCountdown(settings.date, settings.time);
    const tooltip = useTooltip();

    // Los ejemplos de los formatos usan la fecha del evento (o la de hoy).
    const sampleDate = settings.date || today();

    function styleProps(key: StyleKey) {
        return {
            value: settings[key],
            defaultValue: defaults[key],
            onChange: (values: Partial<EventOverlaySettings[StyleKey]>) => patch(key, values),
            colorKey: "color" as const,
            showVisibility: true
        };
    }

    const countdownText =
        countdown.finished && settings.countdownFinishedText
            ? settings.countdownFinishedText
            : `${countdown.days > 0 ? `${countdown.days}d ` : ""}${formatNumber(countdown.hours)}:${formatNumber(
                  countdown.minutes
              )}:${formatNumber(countdown.seconds)}`;

    return (
        <PanelPage
            icon={CalendarClock}
            title={t("app.overlayRegistry.event")}
            saving={saving}
            loading={loading}
            tutorial={TUTORIALS.event}
            actions={
                <>
                    <CustomCodeLink overlay="event" />

                    <HeaderToggle
                        active={settings.visible}
                        onToggle={() => change("visible", !settings.visible)}
                    />
                </>
            }
        >
            <FontStyleField
                title="Hashtag"
                tutorial="content"
                {...styleProps("hashtagStyle")}
            >
                <TextField
                    placeholder="#HashtagDelEvento"
                    {...bind("hashtag")}
                />
            </FontStyleField>

            <PanelSection
                title={t("app.createAlertDefinition.image")}
                description={t("app.event.imageThatWillAppearBeforeThe")}
                muted={!settings.imageVisible}
                actions={
                    <VisibilitySwitch
                        visible={settings.imageVisible}
                        onChange={visible => change("imageVisible", visible)}
                    />
                }
            >
                <PanelField
                    label={t("app.event.imageURL")}
                    className="panel-field--text"
                    reset={{
                        value: settings.imageUrl,
                        defaultValue: defaults.imageUrl,
                        onReset: () => change("imageUrl", defaults.imageUrl)
                    }}
                >
                    <div className="panel-input-clearable">
                        <input
                            className="panel-input panel-text"
                            type="url"
                            value={settings.imageUrl}
                            placeholder={t("app.event.imagePlaceholder")}
                            onChange={event => {
                                change("imageUrl", event.target.value);
                                change("image", "");
                            }}
                        />

                        {settings.imageUrl && (
                            <button
                                type="button"
                                title={t("app.event.deleteURL")}
                                aria-label={t("app.event.deleteURL")}
                                onClick={() => change("imageUrl", "")}
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                </PanelField>

                <PanelField
                    label={t("app.event.libraryImage")}
                    reset={{
                        value: settings.image,
                        defaultValue: defaults.image,
                        onReset: () => change("image", defaults.image)
                    }}
                >
                    <AssetSelector
                        type={AssetType.Image}
                        value={settings.image}
                        onChange={value => {
                            change("image", value);
                            change("imageUrl", "");
                        }}
                    />
                </PanelField>

                <AlignmentField {...bind("imageAlign")} />
            </PanelSection>

            <FontStyleField
                title={t("streamInfoSection.title")}
                showAlign
                {...styleProps("titleStyle")}
            >
                <TextField
                    placeholder={t("app.event.eventTitle")}
                    {...bind("title")}
                />
            </FontStyleField>

            <FontStyleField
                title={t("app.createAlertDefinition.subtitle")}
                showAlign
                {...styleProps("subtitleStyle")}
            >
                <TextField
                    placeholder={t("app.createAlertDefinition.subtitle")}
                    {...bind("subtitle")}
                />
            </FontStyleField>

            <FontStyleField
                title={t("app.event.date")}
                showAlign
                {...styleProps("dateStyle")}
            >
                <div className="panel-row">
                    <TextField
                        label={t("app.event.date")}
                        type="date"
                        {...bind("date")}
                    />

                    <TextField
                        label={t("app.event.format")}
                        placeholder={t("app.event.formatPlaceholder")}
                        {...bind("dateFormat")}
                    />
                </div>

                <div className="panel-chips">
                    {DATE_VARIABLES.map(variable => (
                        <code
                            key={variable}
                            tabIndex={0}
                            {...tooltip.anchor(`${variable} → ${formatEventDate(sampleDate, variable)}`)}
                        >
                            {variable}
                        </code>
                    ))}
                </div>

                {tooltip.portal}

                {settings.date && <div className="panel-preview">{formatEventDate(settings.date, settings.dateFormat)}</div>}
            </FontStyleField>

            <FontStyleField
                title={t("app.event.time")}
                showAlign
                {...styleProps("timeStyle")}
            >
                <TextField
                    type="time"
                    {...bind("time")}
                />
            </FontStyleField>

            <FontStyleField
                title={t("app.event.timeLeft")}
                tutorial="countdown"
                showAlign
                {...styleProps("countdownStyle")}
            >
                <div className="panel-preview panel-preview--large">{countdownText}</div>

                <TextField
                    label={t("app.event.textWhenItEnds")}
                    placeholder={t("app.event.eGTheEventHasStarted")}
                    value={settings.countdownFinishedText ?? ""}
                    defaultValue={defaults.countdownFinishedText ?? ""}
                    onChange={value => change("countdownFinishedText", value)}
                />
            </FontStyleField>
        </PanelPage>
    );
}
