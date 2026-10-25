// src/app/(panel)/panel/event/page.tsx

"use client";

import { CalendarClock, X } from "lucide-react";

import AssetSelector from "@/components/Assets/AssetSelector";
import { AlignmentField, PanelField, TextField, VisibilitySwitch } from "@/components/Panel/Fields";
import FontStyleField from "@/components/Panel/FontStyleField";
import HeaderToggle from "@/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import PanelSection from "@/components/Panel/PanelSection";
import ResetButton from "@/components/Panel/ResetButton";

import useEventCountdown from "@/hooks/useEventCountdown";
import useEventSettings from "@/hooks/useEventSettings";

import AssetType from "@/shared/models/AssetType";
import type { EventOverlaySettings } from "@/shared/models/EventOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

import { formatEventDate } from "@/utils/eventFormatters";

type StyleKey = "titleStyle" | "subtitleStyle" | "dateStyle" | "timeStyle" | "countdownStyle" | "hashtagStyle";

const DATE_VARIABLES = ["{ds}", "{Ds}", "{DS}", "{d}", "{dd}", "{m}", "{mm}", "{mmm}", "{Mmm}", "{MMM}", "{aa}", "{aaaa}"];

function formatNumber(value: number) {
    return String(value).padStart(2, "0");
}

export default function EventPanel() {
    const { settings, defaults, loading, saving, change, patch, bind } = useEventSettings({
        broadcast: MessageType.EventSettingsUpdated
    });

    const countdown = useEventCountdown(settings.date, settings.time);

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
            title="Evento"
            saving={saving}
            loading={loading}
            actions={
                <HeaderToggle
                    active={settings.visible}
                    onToggle={() => change("visible", !settings.visible)}
                />
            }
        >
            <FontStyleField
                title="Hashtag"
                {...styleProps("hashtagStyle")}
            >
                <TextField
                    placeholder="#HashtagDelEvento"
                    {...bind("hashtag")}
                />
            </FontStyleField>

            <PanelSection
                title="Imagen"
                description="Imagen que aparecerá antes del título."
                muted={!settings.imageVisible}
                actions={
                    <>
                        <VisibilitySwitch
                            visible={settings.imageVisible}
                            onChange={visible => change("imageVisible", visible)}
                        />

                        <ResetButton
                            value={settings.imageVisible}
                            defaultValue={defaults.imageVisible}
                            onReset={() => change("imageVisible", defaults.imageVisible)}
                        />
                    </>
                }
            >
                <div className="panel-grid panel-grid--2">
                    <PanelField
                        label="Imagen de la biblioteca"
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

                    <PanelField
                        label="URL de imagen"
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
                                placeholder="https://ejemplo.com/imagen.png"
                                onChange={event => {
                                    change("imageUrl", event.target.value);
                                    change("image", "");
                                }}
                            />

                            {settings.imageUrl && (
                                <button
                                    type="button"
                                    title="Eliminar URL"
                                    aria-label="Eliminar URL"
                                    onClick={() => change("imageUrl", "")}
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </PanelField>
                </div>

                <div className="panel-grid panel-grid--3">
                    <AlignmentField {...bind("imageAlign")} />
                </div>
            </PanelSection>

            <FontStyleField
                title="Título"
                showAlign
                {...styleProps("titleStyle")}
            >
                <TextField
                    placeholder="Título del evento"
                    {...bind("title")}
                />
            </FontStyleField>

            <FontStyleField
                title="Subtítulo"
                showAlign
                {...styleProps("subtitleStyle")}
            >
                <TextField
                    placeholder="Subtítulo"
                    {...bind("subtitle")}
                />
            </FontStyleField>

            <FontStyleField
                title="Fecha"
                showAlign
                {...styleProps("dateStyle")}
            >
                <div className="panel-grid panel-grid--2">
                    <TextField
                        label="Fecha"
                        type="date"
                        {...bind("date")}
                    />

                    <TextField
                        label="Formato"
                        placeholder="{Ds}, {d} de {mmm} de {aaaa}"
                        {...bind("dateFormat")}
                    />
                </div>

                <div className="panel-chips">
                    {DATE_VARIABLES.map(variable => (
                        <code key={variable}>{variable}</code>
                    ))}
                </div>

                {settings.date && <div className="panel-preview">{formatEventDate(settings.date, settings.dateFormat)}</div>}
            </FontStyleField>

            <FontStyleField
                title="Hora"
                showAlign
                {...styleProps("timeStyle")}
            >
                <TextField
                    type="time"
                    {...bind("time")}
                />
            </FontStyleField>

            <FontStyleField
                title="Tiempo restante"
                showAlign
                {...styleProps("countdownStyle")}
            >
                <div className="panel-preview panel-preview--large">{countdownText}</div>

                <TextField
                    label="Texto al finalizar"
                    placeholder="Ej.: ¡El evento ha comenzado!"
                    value={settings.countdownFinishedText ?? ""}
                    defaultValue={defaults.countdownFinishedText ?? ""}
                    onChange={value => change("countdownFinishedText", value)}
                />
            </FontStyleField>
        </PanelPage>
    );
}
