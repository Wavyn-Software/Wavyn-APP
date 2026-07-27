// src/components/Event/EventField.tsx

"use client";

import type { ReactNode } from "react";

import FontSelector from "@/components/Fonts/FontSelector";

interface Props {
    title: string;

    children?: ReactNode;

    visible?: boolean;

    showVisibility?: boolean;

    fontId: string;

    fontFamily: string;

    fontSize: number;

    fontWeight: number;

    color: string;

    onVisibilityChange?(value: boolean): void;

    onFontChange(fontId: string, fontFamily: string): void;

    onFontSizeChange(value: number): void;

    onFontWeightChange(value: number): void;

    onColorChange(value: string): void;
}

export default function EventField({
    title,
    children,
    visible = true,
    showVisibility = true,
    fontId,
    fontFamily,
    fontSize,
    fontWeight,
    color,
    onVisibilityChange,
    onFontChange,
    onFontSizeChange,
    onFontWeightChange,
    onColorChange
}: Readonly<Props>) {
    return (
        <section className={`event-panel-field ${!visible ? "event-panel-field--hidden" : ""}`}>
            <div className="event-panel-field__header">
                <h2>{title}</h2>

                {showVisibility && (
                    <label className="event-panel-switch">
                        <input
                            type="checkbox"
                            checked={visible}
                            onChange={event => onVisibilityChange?.(event.target.checked)}
                        />

                        <span className="event-panel-switch__slider" />

                        <span>{visible ? "Visible" : "Oculto"}</span>
                    </label>
                )}
            </div>

            <div className="event-panel-field__content">
                <div className="event-panel-field__value">{children}</div>

                <div className="event-panel-field__option event-panel-field__option--font">
                    <span>Tipografía</span>

                    <FontSelector
                        fontId={fontId}
                        fontFamily={fontFamily}
                        onChange={onFontChange}
                    />
                </div>

                <label className="event-panel-field__option event-panel-field__option--size">
                    <span>Tamaño</span>

                    <div className="event-panel-number">
                        <input
                            type="number"
                            min={8}
                            max={200}
                            value={fontSize}
                            onChange={event => onFontSizeChange(Number(event.target.value))}
                        />

                        <span>px</span>
                    </div>
                </label>

                <label className="event-panel-field__option event-panel-field__option--weight">
                    <span>Peso</span>

                    <select
                        className="event-panel-select"
                        value={fontWeight}
                        onChange={event => onFontWeightChange(Number(event.target.value))}
                    >
                        <option value={100}>100</option>
                        <option value={200}>200</option>
                        <option value={300}>300</option>
                        <option value={400}>400</option>
                        <option value={500}>500</option>
                        <option value={600}>600</option>
                        <option value={700}>700</option>
                        <option value={800}>800</option>
                        <option value={900}>900</option>
                    </select>
                </label>

                <label className="event-panel-field__option event-panel-field__option--color">
                    <span>Color</span>

                    <div className="event-panel-color">
                        <input
                            type="color"
                            value={color}
                            onChange={event => onColorChange(event.target.value)}
                        />

                        <code>{color}</code>
                    </div>
                </label>
            </div>
        </section>
    );
}
