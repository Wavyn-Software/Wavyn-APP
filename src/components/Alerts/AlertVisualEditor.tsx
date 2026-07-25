"use client";

import { useEffect, useMemo, useState } from "react";

import AlertPreviewPanel from "./AlertPreviewPanel";
import { parseAlertVisualSettings, serializeAlertVisualSettings } from "@/shared/alerts/alertVisualSettings";

interface AlertVisualEditorProps {
    initialTitle?: string;
    initialMessage?: string;
    initialSound?: string | null;
    initialImage?: string | null;
    initialVisualSettings?: string | null;
    onVisualSettingsChange?(value: string): void;
}

export default function AlertVisualEditor({
    initialTitle = "🎉 ¡Nuevo Follow!",
    initialMessage = "¡{user} acaba de seguir el canal!",
    initialSound = null,
    initialImage = null,
    initialVisualSettings = null,
    onVisualSettingsChange
}: Readonly<AlertVisualEditorProps>) {
    const [title, setTitle] = useState(initialTitle);
    const [message, setMessage] = useState(initialMessage);
    const [position, setPosition] = useState({ x: 24, y: 24 });
    const [scale, setScale] = useState(1);
    const [fontSize, setFontSize] = useState(28);
    const [textColor, setTextColor] = useState("#ffffff");
    const [backgroundColor, setBackgroundColor] = useState("rgba(0,0,0,0.8)");
    const [alignment, setAlignment] = useState<"left" | "center" | "right">("left");
    const [fontFamily, setFontFamily] = useState("Arial");

    useEffect(() => {
        const parsed = parseAlertVisualSettings(initialVisualSettings);

        setPosition({ x: parsed.positionX, y: parsed.positionY });
        setScale(parsed.scale);
        setFontSize(parsed.fontSize);
        setTextColor(parsed.textColor);
        setBackgroundColor(parsed.backgroundColor);
        setAlignment(parsed.alignment);
        setFontFamily(parsed.fontFamily);
    }, [initialVisualSettings]);

    useEffect(() => {
        onVisualSettingsChange?.(
            serializeAlertVisualSettings({
                positionX: position.x,
                positionY: position.y,
                scale,
                fontSize,
                textColor,
                backgroundColor,
                alignment,
                fontFamily
            })
        );
    }, [alignment, backgroundColor, fontFamily, fontSize, onVisualSettingsChange, position.x, position.y, scale, textColor]);

    const previewStyle = useMemo(
        () => ({
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`
        }),
        [position.x, position.y, scale]
    );

    return (
        <div style={{ display: "grid", gap: 16, marginTop: 24 }}>
            <div style={{ display: "grid", gap: 8 }}>
                <label>
                    Título
                    <input
                        value={title}
                        onChange={event => setTitle(event.target.value)}
                    />
                </label>

                <label>
                    Mensaje
                    <textarea
                        value={message}
                        onChange={event => setMessage(event.target.value)}
                    />
                </label>

                <label>
                    Posición X
                    <input
                        type="number"
                        value={position.x}
                        onChange={event => setPosition(current => ({ ...current, x: Number(event.target.value) }))}
                    />
                </label>

                <label>
                    Posición Y
                    <input
                        type="number"
                        value={position.y}
                        onChange={event => setPosition(current => ({ ...current, y: Number(event.target.value) }))}
                    />
                </label>

                <label>
                    Escala
                    <input
                        type="range"
                        min="0.7"
                        max="1.4"
                        step="0.1"
                        value={scale}
                        onChange={event => setScale(Number(event.target.value))}
                    />
                </label>

                <label>
                    Tamaño de texto
                    <input
                        type="range"
                        min="16"
                        max="48"
                        step="1"
                        value={fontSize}
                        onChange={event => setFontSize(Number(event.target.value))}
                    />
                </label>

                <label>
                    Color de texto
                    <input
                        type="color"
                        value={textColor}
                        onChange={event => setTextColor(event.target.value)}
                    />
                </label>

                <label>
                    Color de fondo
                    <input
                        type="color"
                        value={backgroundColor === "rgba(0,0,0,0.8)" ? "#000000" : backgroundColor}
                        onChange={event => setBackgroundColor(event.target.value)}
                    />
                </label>

                <label>
                    Alineación
                    <select
                        value={alignment}
                        onChange={event => setAlignment(event.target.value as "left" | "center" | "right")}
                    >
                        <option value="left">Izquierda</option>
                        <option value="center">Centro</option>
                        <option value="right">Derecha</option>
                    </select>
                </label>

                <label>
                    Fuente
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
            </div>

            <div style={{ border: "1px solid #ccc", padding: 16, minHeight: 220, overflow: "hidden", position: "relative" }}>
                <div style={{ ...previewStyle, position: "absolute" }}>
                    <div
                        style={{
                            background: backgroundColor,
                            color: textColor,
                            padding: "12px 16px",
                            borderRadius: 12,
                            fontSize: `${fontSize}px`,
                            lineHeight: 1.2,
                            display: "inline-block",
                            fontFamily,
                            textAlign: alignment as "left" | "center" | "right"
                        }}
                    >
                        <strong>{title}</strong>
                        <div>{message}</div>
                    </div>
                </div>
            </div>

            <AlertPreviewPanel
                title={title}
                message={message}
                sound={initialSound}
                image={initialImage}
            />
        </div>
    );
}
