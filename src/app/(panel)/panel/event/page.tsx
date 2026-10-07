// src/app/(panel)/panel/event/page.tsx

"use client";

import { CalendarClock, Eye, EyeOff, X } from "lucide-react";

import AssetSelector from "@/components/Assets/AssetSelector";
import EventField from "@/components/Event/EventField";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";

import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useEventCountdown from "@/hooks/useEventCountdown";
import useEventSettings from "@/hooks/useEventSettings";

import AssetType from "@/shared/models/AssetType";
import type { EventOverlaySettings, EventTextStyle } from "@/shared/models/EventOverlaySettings";

import useSocket from "@/core/socket/useSocket";

import { MessageType } from "@/shared/socket/MessageType";

import AlignmentBottons from "@/components/Panel/AlignmentBottons";
import { formatEventDate } from "@/utils/eventFormatters";

function formatNumber(value: number) {
    return String(value).padStart(2, "0");
}

export default function EventPanel() {
    const socket = useSocket();

    const { settings, setSettings, loading, saving } = useEventSettings({
        onSaved: settings => {
            socket.send({
                type: MessageType.EventSettingsUpdated,
                data: settings
            });
        }
    });

    const autosaveStatus = useAutosaveStatus(saving);

    const countdown = useEventCountdown(settings.date, settings.time);

    function change<K extends keyof EventOverlaySettings>(key: K, value: EventOverlaySettings[K]) {
        setSettings(current => ({
            ...current,

            [key]: value
        }));
    }

    function changeStyle(
        key: "titleStyle" | "subtitleStyle" | "dateStyle" | "timeStyle" | "countdownStyle" | "hashtagStyle",
        values: Partial<EventTextStyle>
    ) {
        setSettings(current => ({
            ...current,

            [key]: {
                ...current[key],

                ...values
            }
        }));
    }

    if (loading) {
        return (
            <main className="event-panel">
                <div className="event-panel__loading">Cargando configuración...</div>
            </main>
        );
    }

    return (
        <main className="event-panel">
            <header className="event-panel__header">
                <div className="event-panel__title">
                    <CalendarClock size={17} />

                    <span>Evento</span>
                </div>

                <div className="event-panel__header-status">
                    <AutosaveStatus status={autosaveStatus} />

                    <button
                        type="button"
                        className={`event-panel__visibility ${
                            settings.visible ? "event-panel__visibility--visible" : "event-panel__visibility--hidden"
                        }`}
                        title={settings.visible ? "Ocultar overlay" : "Mostrar overlay"}
                        onClick={() => change("visible", !settings.visible)}
                    >
                        {settings.visible ? <Eye size={15} /> : <EyeOff size={15} />}

                        {settings.visible ? "Overlay visible" : "Overlay oculto"}
                    </button>
                </div>
            </header>

            <div className="event-panel__fields">
                <EventField
                    title="Hashtag"
                    visible={settings.hashtagStyle.visible}
                    fontId={settings.hashtagStyle.fontId}
                    fontFamily={settings.hashtagStyle.fontFamily}
                    fontSize={settings.hashtagStyle.fontSize}
                    fontWeight={settings.hashtagStyle.fontWeight}
                    color={settings.hashtagStyle.color}
                    disbaleAlign
                    onVisibilityChange={visible =>
                        changeStyle("hashtagStyle", {
                            visible
                        })
                    }
                    onFontChange={(fontId, fontFamily) =>
                        changeStyle("hashtagStyle", {
                            fontId,
                            fontFamily
                        })
                    }
                    onFontSizeChange={fontSize => changeStyle("hashtagStyle", { fontSize })}
                    onFontWeightChange={fontWeight => changeStyle("hashtagStyle", { fontWeight })}
                    onColorChange={color => changeStyle("hashtagStyle", { color })}
                >
                    <input
                        className="event-panel-control"
                        type="text"
                        value={settings.hashtag}
                        placeholder="#HashtagDelEvento"
                        onChange={event => change("hashtag", event.target.value)}
                    />
                </EventField>

                <div className="event-panel__separator" />

                <section className={`event-panel-image ${!settings.imageVisible ? "event-panel-image--hidden" : ""}`}>
                    <div className="event-panel-image__header">
                        <div>
                            <h2>Imagen</h2>

                            <span>Imagen que aparecerá antes del título.</span>
                        </div>

                        <label className="event-panel-switch">
                            <input
                                type="checkbox"
                                checked={settings.imageVisible}
                                onChange={event => change("imageVisible", event.target.checked)}
                            />

                            <span className="event-panel-switch__slider" />

                            <span>{settings.imageVisible ? "Visible" : "Oculto"}</span>
                        </label>
                    </div>

                    <div className="event-panel-image__selector">
                        <AssetSelector
                            type={AssetType.Image}
                            value={settings.image}
                            onChange={value => {
                                change("image", value);
                                change("imageUrl", "");
                            }}
                        />
                    </div>

                    <div className="event-panel-image__url">
                        <span>URL de imagen</span>

                        <div className="event-panel-image__url-input">
                            <input
                                className="event-panel-control"
                                type="url"
                                value={settings.imageUrl}
                                placeholder="https://ejemplo.com/imagen.png"
                                onChange={event => {
                                    const value = event.target.value;

                                    change("imageUrl", value);
                                    change("image", "");
                                }}
                            />

                            {settings.imageUrl && (
                                <button
                                    type="button"
                                    className="event-panel-image__url-clear"
                                    title="Eliminar URL"
                                    aria-label="Eliminar URL"
                                    onClick={() => change("imageUrl", "")}
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="event-panel-image__actions">
                        <div className="event-panel-image__alignment">
                            <span>Alineación</span>

                            <AlignmentBottons
                                value={settings.imageAlign}
                                onChange={imageAlign => change("imageAlign", imageAlign)}
                            />
                        </div>
                    </div>
                </section>

                <EventField
                    title="Título"
                    visible={settings.titleStyle.visible}
                    fontId={settings.titleStyle.fontId}
                    fontFamily={settings.titleStyle.fontFamily}
                    fontSize={settings.titleStyle.fontSize}
                    fontWeight={settings.titleStyle.fontWeight}
                    color={settings.titleStyle.color}
                    align={settings.titleStyle.align}
                    onVisibilityChange={visible =>
                        changeStyle("titleStyle", {
                            visible
                        })
                    }
                    onFontChange={(fontId, fontFamily) =>
                        changeStyle("titleStyle", {
                            fontId,
                            fontFamily
                        })
                    }
                    onFontSizeChange={fontSize =>
                        changeStyle("titleStyle", {
                            fontSize
                        })
                    }
                    onFontWeightChange={fontWeight =>
                        changeStyle("titleStyle", {
                            fontWeight
                        })
                    }
                    onColorChange={color =>
                        changeStyle("titleStyle", {
                            color
                        })
                    }

                    onAlignChange={align =>
                        changeStyle("titleStyle", {
                            align
                        })
                    }
                >
                    <input
                        className="event-panel-control"
                        type="text"
                        value={settings.title}
                        placeholder="Título del evento"
                        onChange={event => change("title", event.target.value)}
                    />
                </EventField>

                <EventField
                    title="Subtítulo"
                    visible={settings.subtitleStyle.visible}
                    fontId={settings.subtitleStyle.fontId}
                    fontFamily={settings.subtitleStyle.fontFamily}
                    fontSize={settings.subtitleStyle.fontSize}
                    fontWeight={settings.subtitleStyle.fontWeight}
                    color={settings.subtitleStyle.color}
                    align={settings.subtitleStyle.align}
                    onVisibilityChange={visible =>
                        changeStyle("subtitleStyle", {
                            visible
                        })
                    }
                    onFontChange={(fontId, fontFamily) =>
                        changeStyle("subtitleStyle", {
                            fontId,
                            fontFamily
                        })
                    }
                    onFontSizeChange={fontSize =>
                        changeStyle("subtitleStyle", {
                            fontSize
                        })
                    }
                    onFontWeightChange={fontWeight =>
                        changeStyle("subtitleStyle", {
                            fontWeight
                        })
                    }
                    onColorChange={color =>
                        changeStyle("subtitleStyle", {
                            color
                        })
                    }
                    onAlignChange={align =>
                        changeStyle("subtitleStyle", {
                            align
                        })
                    }
                >
                    <input
                        className="event-panel-control"
                        type="text"
                        value={settings.subtitle}
                        placeholder="Subtítulo"
                        onChange={event => change("subtitle", event.target.value)}
                    />
                </EventField>

                <EventField
                    title="Fecha"
                    visible={settings.dateStyle.visible}
                    fontId={settings.dateStyle.fontId}
                    fontFamily={settings.dateStyle.fontFamily}
                    fontSize={settings.dateStyle.fontSize}
                    fontWeight={settings.dateStyle.fontWeight}
                    color={settings.dateStyle.color}
                    align={settings.dateStyle.align}
                    onVisibilityChange={visible => {
                        changeStyle("dateStyle", {
                            visible
                        });
                    }}
                    onFontChange={(fontId, fontFamily) =>
                        changeStyle("dateStyle", {
                            fontId,
                            fontFamily
                        })
                    }
                    onFontSizeChange={fontSize =>
                        changeStyle("dateStyle", {
                            fontSize
                        })
                    }
                    onFontWeightChange={fontWeight =>
                        changeStyle("dateStyle", {
                            fontWeight
                        })
                    }
                    onColorChange={color =>
                        changeStyle("dateStyle", {
                            color
                        })
                    }
                    onAlignChange={align =>
                        changeStyle("dateStyle", {
                            align
                        })
                    }
                >
                    <div className="event-panel-date-fields">
                        <input
                            className="event-panel-control"
                            type="date"
                            value={settings.date}
                            onChange={event => change("date", event.target.value)}
                        />

                        <div className="event-panel-date-format">
                            <span>Formato</span>

                            <input
                                className="event-panel-control"
                                type="text"
                                value={settings.dateFormat}
                                placeholder="{Ds}, {d} de {mmm} de {aaaa}"
                                onChange={event => change("dateFormat", event.target.value)}
                            />

                            <div className="event-panel-date-variables">
                                <code>{"{ds}"}</code>
                                <code>{"{Ds}"}</code>
                                <code>{"{DS}"}</code>
                                <code>{"{d}"}</code>
                                <code>{"{dd}"}</code>
                                <code>{"{m}"}</code>
                                <code>{"{mm}"}</code>
                                <code>{"{mmm}"}</code>
                                <code>{"{Mmm}"}</code>
                                <code>{"{MMM}"}</code>
                                <code>{"{aa}"}</code>
                                <code>{"{aaaa}"}</code>
                            </div>
                        </div>

                        {settings.date && (
                            <div className="event-panel-value-preview">{formatEventDate(settings.date, settings.dateFormat)}</div>
                        )}
                    </div>
                </EventField>

                <EventField
                    title="Hora"
                    visible={settings.timeStyle.visible}
                    fontId={settings.timeStyle.fontId}
                    fontFamily={settings.timeStyle.fontFamily}
                    fontSize={settings.timeStyle.fontSize}
                    fontWeight={settings.timeStyle.fontWeight}
                    color={settings.timeStyle.color}
                    align={settings.timeStyle.align}
                    onVisibilityChange={visible => {
                        changeStyle("timeStyle", {
                            visible
                        });
                    }}
                    onFontChange={(fontId, fontFamily) =>
                        changeStyle("timeStyle", {
                            fontId,
                            fontFamily
                        })
                    }
                    onFontSizeChange={fontSize =>
                        changeStyle("timeStyle", {
                            fontSize
                        })
                    }
                    onFontWeightChange={fontWeight =>
                        changeStyle("timeStyle", {
                            fontWeight
                        })
                    }
                    onColorChange={color =>
                        changeStyle("timeStyle", {
                            color
                        })
                    }
                    onAlignChange={align =>
                        changeStyle("timeStyle", {
                            align
                        })
                    }
                >
                    <input
                        className="event-panel-control"
                        type="time"
                        value={settings.time}
                        onChange={event => change("time", event.target.value)}
                    />
                </EventField>

                <EventField
                    title="Tiempo restante"
                    visible={settings.countdownStyle.visible}
                    fontId={settings.countdownStyle.fontId}
                    fontFamily={settings.countdownStyle.fontFamily}
                    fontSize={settings.countdownStyle.fontSize}
                    fontWeight={settings.countdownStyle.fontWeight}
                    color={settings.countdownStyle.color}
                    align={settings.countdownStyle.align}
                    onVisibilityChange={visible =>
                        changeStyle("countdownStyle", {
                            visible
                        })
                    }
                    onFontChange={(fontId, fontFamily) =>
                        changeStyle("countdownStyle", {
                            fontId,
                            fontFamily
                        })
                    }
                    onFontSizeChange={fontSize =>
                        changeStyle("countdownStyle", {
                            fontSize
                        })
                    }
                    onFontWeightChange={fontWeight =>
                        changeStyle("countdownStyle", {
                            fontWeight
                        })
                    }
                    onColorChange={color =>
                        changeStyle("countdownStyle", {
                            color
                        })
                    }
                    onAlignChange={align =>
                        changeStyle("countdownStyle", {
                            align
                        })
                    }
                >
                    <div className="event-panel-fields-container">
                        <div className="event-panel-countdown-preview">
                            {countdown.finished && settings.countdownFinishedText
                                ? settings.countdownFinishedText
                                : `${countdown.days > 0 ? `${countdown.days}d ` : ""}${formatNumber(countdown.hours)}:${formatNumber(
                                      countdown.minutes
                                  )}:${formatNumber(countdown.seconds)}`}
                        </div>

                        <input
                            className="event-panel-control"
                            type="text"
                            value={settings.countdownFinishedText}
                            placeholder="Ej.: ¡El evento ha comenzado!"
                            onChange={event => change("countdownFinishedText", event.target.value)}
                        />
                    </div>
                </EventField>
            </div>
        </main>
    );
}
