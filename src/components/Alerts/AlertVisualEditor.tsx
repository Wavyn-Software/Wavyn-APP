// src/components/Alerts/AlertVisualEditor.tsx
"use client";

import { useEffect, useRef, useState } from "react";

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

    const [fontFamily, setFontFamily] = useState(initial.fontFamily);

    /*
     * Evita guardar inmediatamente los valores
     * simplemente por montar el componente.
     */
    const loadingSettings = useRef(false);

    useEffect(() => {
        loadingSettings.current = true;

        const parsed = parseAlertVisualSettings(initialVisualSettings);

        setMaxWidth(parsed.maxWidth);
        setMaxHeight(parsed.maxHeight);

        setFontSize(parsed.fontSize);

        setTextColor(parsed.textColor);

        setBackgroundColor(parsed.backgroundColor === "rgba(0,0,0,0.8)" ? "#000000" : parsed.backgroundColor);

        setAlignment(parsed.alignment);

        setFontFamily(parsed.fontFamily);
    }, [alertType]);

    /*
     * Guardar cambios visuales.
     */
    useEffect(() => {
        if (loadingSettings.current) {
            loadingSettings.current = false;

            return;
        }

        const value = serializeAlertVisualSettings({
            maxWidth,
            maxHeight,
            fontSize,
            textColor,
            backgroundColor,
            alignment,
            fontFamily
        });

        onVisualSettingsChange?.(value);
    }, [maxWidth, maxHeight, fontSize, textColor, backgroundColor, alignment, fontFamily, onVisualSettingsChange]);

    return (
        <div className="alert-editor">
            <AlertPreviewPanel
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

                            <input
                                type="number"
                                min="100"
                                value={maxWidth}
                                onChange={event => setMaxWidth(Number(event.target.value))}
                            />
                        </label>

                        <label className="alert-editor-field">
                            <span>Alto máximo</span>

                            <input
                                type="number"
                                min="100"
                                value={maxHeight}
                                onChange={event => setMaxHeight(Number(event.target.value))}
                            />
                        </label>
                    </div>
                </div>

                <div className="alert-editor-group">
                    <div className="alert-editor-group-header">
                        <h3>Tipografía</h3>
                    </div>

                    <label className="alert-editor-field">
                        <span>Fuente</span>

                        <select
                            value={fontFamily}
                            onChange={event => setFontFamily(event.target.value)}
                        >
                            <option value="Arial">Arial</option>

                            <option value="Verdana">Verdana</option>

                            <option value="Georgia">Georgia</option>

                            <option value="Times New Roman">Times New Roman</option>
                        </select>
                    </label>

                    <label className="alert-editor-field">
                        <div className="alert-editor-field-heading">
                            <span>Tamaño</span>

                            <strong>{fontSize}px</strong>
                        </div>

                        <input
                            type="range"
                            min="16"
                            max="48"
                            step="1"
                            value={fontSize}
                            onChange={event => setFontSize(Number(event.target.value))}
                        />
                    </label>

                    <label className="alert-editor-field">
                        <span>Alineación</span>

                        <select
                            value={alignment}
                            onChange={event => setAlignment(event.target.value as "left" | "center" | "right")}
                        >
                            <option value="left">Izquierda</option>

                            <option value="center">Centro</option>

                            <option value="right">Derecha</option>
                        </select>
                    </label>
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
