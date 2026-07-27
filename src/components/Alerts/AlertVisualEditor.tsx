// src/components/Alerts/AlertVisualEditor.tsx

"use client";

import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import FontSelector from "@/components/Fonts/FontSelector";
import AlertPreviewPanel from "./AlertPreviewPanel";

import { parseAlertVisualSettings, serializeAlertVisualSettings } from "@/shared/alerts/alertVisualSettings";

interface AlertVisualEditorProps {
    alertType: string;

    title: string;

    message: string;

    sound?: string | null;

    image?: string | null;

    initialVisualSettings?: string | null;

    onVisualSettingsChange?(value: string): void;
}

export default function AlertVisualEditor({
    alertType,
    title,
    message,
    sound = null,
    image = null,
    initialVisualSettings = null,
    onVisualSettingsChange
}: Readonly<AlertVisualEditorProps>) {
    const initial = parseAlertVisualSettings(initialVisualSettings);

    const [maxWidth, setMaxWidth] = useState(initial.maxWidth);
    const [maxHeight, setMaxHeight] = useState(initial.maxHeight);

    const [fontSize, setFontSize] = useState(initial.fontSize);

    const [textColor, setTextColor] = useState(initial.textColor);

    const [backgroundColor, setBackgroundColor] = useState(
        initial.backgroundColor === "rgba(0,0,0,0.8)" ? "#000000" : initial.backgroundColor
    );

    const [alignment, setAlignment] = useState<"left" | "center" | "right">(initial.alignment);

    const [fontId, setFontId] = useState(initial.fontId ?? "");
    const [fontFamily, setFontFamily] = useState(initial.fontFamily);

    /*
     * Cada modificación del editor visual se copia
     * inmediatamente al estado general del Dashboard.
     *
     * El botón "Guardar cambios" persistirá posteriormente
     * este estado mediante useSettings().
     */
    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const firstRender = useRef(true);

    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;

            return;
        }

        const value = serializeAlertVisualSettings({
            maxWidth,
            maxHeight,
            fontSize,
            textColor,
            backgroundColor,
            alignment,
            fontId,
            fontFamily
        });

        onVisualSettingsChange?.(value);

        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
        }

        saveTimeout.current = setTimeout(() => {
            void fetch("/api/settings", {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    key: `${alertType}.visual`,
                    value
                })
            });
        }, 400);

        return () => {
            if (saveTimeout.current) {
                clearTimeout(saveTimeout.current);
            }
        };
    }, [
        alertType,
        maxWidth,
        maxHeight,
        fontSize,
        textColor,
        backgroundColor,
        alignment,
        fontId,
        fontFamily,
        onVisualSettingsChange
    ]);

    return (
        <div className="alert-editor">
            <AlertPreviewPanel
                alertType={alertType}
                title={title}
                message={message}
                sound={sound}
                image={image}
                visual={{
                    maxWidth,
                    maxHeight,
                    fontSize,
                    textColor,
                    backgroundColor,
                    alignment,
                    fontId,
                    fontFamily
                }}
            />

            <div className="alert-editor-controls">
                <div className="alert-editor-group">
                    <div className="alert-editor-group-header">
                        <h3>Dimensiones</h3>
                    </div>

                    <div className="alert-editor-row">
                        <label className="alert-editor-field">
                            <span>Ancho máximo</span>

                            <div className="alert-editor-number">
                                <input
                                    type="number"
                                    min={100}
                                    step={10}
                                    value={maxWidth}
                                    onChange={event => setMaxWidth(Number(event.target.value))}
                                />

                                <span>px</span>
                            </div>
                        </label>

                        <label className="alert-editor-field">
                            <span>Alto máximo</span>

                            <div className="alert-editor-number">
                                <input
                                    type="number"
                                    min={100}
                                    step={10}
                                    value={maxHeight}
                                    onChange={event => setMaxHeight(Number(event.target.value))}
                                />

                                <span>px</span>
                            </div>
                        </label>
                    </div>
                </div>

                <div className="alert-editor-group">
                    <div className="alert-editor-group-header">
                        <h3>Tipografía</h3>
                    </div>

                    <label className="alert-editor-field">
                        <span>Fuente</span>

                        <FontSelector
                            fontId={fontId}
                            fontFamily={fontFamily}
                            onChange={(newFontId, newFontFamily) => {
                                setFontId(newFontId);
                                setFontFamily(newFontFamily);
                            }}
                        />
                    </label>

                    <label className="alert-editor-field">
                        <span>Tamaño del texto</span>

                        <div className="alert-editor-number">
                            <input
                                type="number"
                                min={8}
                                max={200}
                                step={1}
                                value={fontSize}
                                onChange={event => setFontSize(Number(event.target.value))}
                            />

                            <span>px</span>
                        </div>
                    </label>

                    <div className="alert-editor-field">
                        <span>Alineación</span>

                        <div className="alert-editor-alignment">
                            <button
                                type="button"
                                title="Alinear a la izquierda"
                                aria-label="Alinear a la izquierda"
                                aria-pressed={alignment === "left"}
                                className={alignment === "left" ? "active" : ""}
                                onClick={() => setAlignment("left")}
                            >
                                <AlignLeft size={16} />
                            </button>

                            <button
                                type="button"
                                title="Centrar"
                                aria-label="Centrar"
                                aria-pressed={alignment === "center"}
                                className={alignment === "center" ? "active" : ""}
                                onClick={() => setAlignment("center")}
                            >
                                <AlignCenter size={16} />
                            </button>

                            <button
                                type="button"
                                title="Alinear a la derecha"
                                aria-label="Alinear a la derecha"
                                aria-pressed={alignment === "right"}
                                className={alignment === "right" ? "active" : ""}
                                onClick={() => setAlignment("right")}
                            >
                                <AlignRight size={16} />
                            </button>
                        </div>
                    </div>
                </div>

                <div className="alert-editor-group">
                    <div className="alert-editor-group-header">
                        <h3>Colores</h3>
                    </div>

                    <div className="alert-editor-colors">
                        <label className="alert-editor-color">
                            <span>Texto</span>

                            <input
                                type="color"
                                value={textColor}
                                onChange={event => setTextColor(event.target.value)}
                            />

                            <code>{textColor}</code>
                        </label>

                        <label className="alert-editor-color">
                            <span>Fondo</span>

                            <input
                                type="color"
                                value={backgroundColor}
                                onChange={event => setBackgroundColor(event.target.value)}
                            />

                            <code>{backgroundColor}</code>
                        </label>
                    </div>
                </div>
            </div>
        </div>
    );
}
