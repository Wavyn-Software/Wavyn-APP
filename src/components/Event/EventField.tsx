// src/components/Event/EventField.tsx

"use client";

import type { ReactNode } from "react";

import FontSelector from "@/components/Fonts/FontSelector";
import AlignmentBottons from "@/components/Panel/AlignmentBottons";

import type { AlignmentBottons as AlignmentBottonsType } from "@/shared/models/EventOverlaySettings";

interface Props {
    title: string;

    children?: ReactNode;

    visible: boolean;

    fontId: string;

    fontFamily: string;

    fontSize: number;

    fontWeight: number;

    color: string;

    align?: AlignmentBottonsType;

    onVisibilityChange(value: boolean): void;

    onFontChange(fontId: string, fontFamily: string): void;

    onFontSizeChange(value: number): void;

    onFontWeightChange(value: number): void;

    onColorChange(value: string): void;

    onAlignChange?(value: AlignmentBottonsType): void;

    disbaleAlign?: boolean;
}

export default function EventField({
    title,
    children,
    visible,
    fontId,
    fontFamily,
    fontSize,
    fontWeight,
    color,
    align,
    onVisibilityChange,
    onFontChange,
    onFontSizeChange,
    onFontWeightChange,
    onColorChange,
    onAlignChange,
    disbaleAlign
}: Readonly<Props>) {
    if (!disbaleAlign && (!onAlignChange || !align)) {
        throw new Error("EventField: 'align' y 'onAlignChange' son obligatorios cuando disbaleAlign es false.");
    }

    return (
        <section className={`event-panel-field ${!visible ? "event-panel-field--hidden" : ""}`}>
            <div className="event-panel-field__header">
                <h2>{title}</h2>

                <label className="event-panel-switch">
                    <input
                        type="checkbox"
                        checked={visible}
                        onChange={event => onVisibilityChange(event.target.checked)}
                    />

                    <span className="event-panel-switch__slider" />

                    <span>{visible ? "Visible" : "Oculto"}</span>
                </label>
            </div>

            <div className="event-panel-field__content">
                <div className="event-panel-field__value">{children}</div>

                <div className="event-panel-field__options">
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
                                step={1}
                                value={fontSize}
                                onChange={event => onFontSizeChange(Number(event.target.value))}
                            />

                            <span>px</span>
                        </div>
                    </label>

                    <label className="event-panel-field__option event-panel-field__option--weight">
                        <span>Peso</span>

                        <div className="event-panel-number">
                            <input
                                type="number"
                                min={100}
                                max={900}
                                step={100}
                                value={fontWeight}
                                onChange={event => onFontWeightChange(Number(event.target.value))}
                            />
                        </div>
                    </label>

                    <label className="event-panel-field__option event-panel-field__option--color">
                        <span>Color</span>

                        <div className="event-panel-color">
                            <input
                                type="color"
                                value={color.toUpperCase()}
                                onChange={event => onColorChange(event.target.value.toUpperCase())}
                            />

                            <code>{color}</code>
                        </div>
                    </label>

                    {!disbaleAlign && (
                        <div className="event-panel-field__option event-panel-field__option--align">
                            <span>Alineación</span>

                            <AlignmentBottons
                                isTextAlign
                                value={align!}
                                onChange={onAlignChange!}
                            />
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
