// src/app/(panel)/panel/event/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";

import { useEffect, useRef, useState } from "react";

import AssetSelector from "@/components/Assets/AssetSelector";
import EventField from "@/components/Event/EventField";

import useEventCountdown from "@/hooks/useEventCountdown";
import useEventSettings from "@/hooks/useEventSettings";

import AssetType from "@/shared/models/AssetType";
import type { EventOverlaySettings, EventTextStyle } from "@/shared/models/EventOverlaySettings";

function formatNumber(value: number) {
    return String(value).padStart(2, "0");
}

export default function EventPanel() {
    const { settings, setSettings, loading } = useEventSettings();

    type SaveStatus = "idle" | "saving" | "saved";

    const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");

    const loaded = useRef(false);

    const saveVersion = useRef(0);

    const countdown = useEventCountdown(settings.date, settings.time);

    useEffect(() => {
        if (loading) {
            return;
        }

        if (!loaded.current) {
            loaded.current = true;

            return;
        }

        const version = ++saveVersion.current;

        const timeout = window.setTimeout(async () => {
            setSaveStatus("saving");

            try {
                const response = await fetch("/api/event", {
                    method: "PUT",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(settings)
                });

                if (!response.ok) {
                    throw new Error("No se pudo guardar la configuración.");
                }

                if (version !== saveVersion.current) {
                    return;
                }

                setSaveStatus("saved");

                window.setTimeout(() => {
                    if (version === saveVersion.current) {
                        setSaveStatus("idle");
                    }
                }, 2500);
            } catch (error) {
                console.error("Error guardando configuración del evento:", error);

                if (version === saveVersion.current) {
                    setSaveStatus("idle");
                }
            }
        }, 500);

        return () => {
            window.clearTimeout(timeout);
        };
    }, [settings, loading]);

    function change<K extends keyof EventOverlaySettings>(key: K, value: EventOverlaySettings[K]) {
        setSettings(current => ({
            ...current,

            [key]: value
        }));
    }

    function changeStyle(key: "subtitleStyle" | "dateStyle" | "timeStyle" | "countdownStyle", values: Partial<EventTextStyle>) {
        setSettings(current => ({
            ...current,

            [key]: {
                ...current[key],

                ...values
            }
        }));
    }

    function changeTitleStyle(values: Partial<EventOverlaySettings["titleStyle"]>) {
        setSettings(current => ({
            ...current,

            titleStyle: {
                ...current.titleStyle,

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
                <div>
                    <span>Overlay</span>

                    <h1>Evento</h1>
                </div>

                <div className="event-panel__header-status">
                    <div className="event-panel__autosave-slot">
                        <AnimatePresence mode="wait">
                            {saveStatus !== "idle" && (
                                <motion.div
                                    key={saveStatus}
                                    className={`event-panel-autosave event-panel-autosave--${saveStatus}`}
                                    initial={{
                                        opacity: 0,
                                        y: -4
                                    }}
                                    animate={{
                                        opacity: 1,
                                        y: 0
                                    }}
                                    exit={{
                                        opacity: 0,
                                        y: 4
                                    }}
                                    transition={{
                                        duration: 0.2
                                    }}
                                >
                                    {saveStatus === "saving" ? (
                                        <>
                                            <span className="event-panel-autosave-spinner" />
                                            Guardando...
                                        </>
                                    ) : (
                                        <>
                                            <span className="event-panel-autosave-check">✓</span>
                                            Cambios guardados automáticamente
                                        </>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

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
                <section className="event-panel-image">
                    <div className="event-panel-image__header">
                        <div>
                            <h2>Imagen</h2>

                            <span>Imagen que aparecerá antes del título.</span>
                        </div>
                    </div>

                    <div className="event-panel-image__selector">
                        <AssetSelector
                            type={AssetType.Image}
                            value={settings.image}
                            onChange={value => change("image", value)}
                        />
                    </div>
                </section>

                <EventField
                    title="Título"
                    showVisibility={false}
                    fontId={settings.titleStyle.fontId}
                    fontFamily={settings.titleStyle.fontFamily}
                    fontSize={settings.titleStyle.fontSize}
                    fontWeight={settings.titleStyle.fontWeight}
                    color={settings.titleStyle.color}
                    onFontChange={(fontId, fontFamily) =>
                        changeTitleStyle({
                            fontId,
                            fontFamily
                        })
                    }
                    onFontSizeChange={fontSize =>
                        changeTitleStyle({
                            fontSize
                        })
                    }
                    onFontWeightChange={fontWeight =>
                        changeTitleStyle({
                            fontWeight
                        })
                    }
                    onColorChange={color =>
                        changeTitleStyle({
                            color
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
                    onVisibilityChange={visible =>
                        changeStyle("dateStyle", {
                            visible
                        })
                    }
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
                >
                    <input
                        className="event-panel-control"
                        type="date"
                        value={settings.date}
                        onChange={event => change("date", event.target.value)}
                    />
                </EventField>

                <EventField
                    title="Hora"
                    visible={settings.timeStyle.visible}
                    fontId={settings.timeStyle.fontId}
                    fontFamily={settings.timeStyle.fontFamily}
                    fontSize={settings.timeStyle.fontSize}
                    fontWeight={settings.timeStyle.fontWeight}
                    color={settings.timeStyle.color}
                    onVisibilityChange={visible =>
                        changeStyle("timeStyle", {
                            visible
                        })
                    }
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
                >
                    <div className="event-panel-countdown-preview">
                        {countdown.days > 0 && `${countdown.days}d `}
                        {formatNumber(countdown.hours)}:{formatNumber(countdown.minutes)}:{formatNumber(countdown.seconds)}
                    </div>
                </EventField>
            </div>
        </main>
    );
}
