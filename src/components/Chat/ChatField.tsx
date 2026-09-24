// src/components/Chat/ChatField.tsx

"use client";

import type { ReactNode } from "react";

import FontSelector from "@/components/Fonts/FontSelector";

interface Props {
    title: string;
    children?: ReactNode;
    visible?: boolean;
    onVisibilityChange?: (value: boolean) => void;
    headerAction?: ReactNode;
}

interface FontProps {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    textWidth?: number;
    onFontChange: (fontId: string, fontFamily: string) => void;
    onFontSizeChange: (value: number) => void;
    onFontWeightChange: (value: number) => void;
    onTextWidthChange?: (value: number) => void;
}

interface ColorProps {
    color: string;
    onChange: (value: string) => void;
}

interface NumberProps {
    label: string;
    value: number;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    onChange: (value: number) => void;
}

export default function ChatField({ title, children, visible, onVisibilityChange, headerAction }: Readonly<Props>) {
    return (
        <section className={`chat-panel-field ${visible === false ? "chat-panel-field--hidden" : ""}`}>
            <div className="chat-panel-field__header">
                <h2>{title}</h2>

                <div className="chat-panel-field__header-actions">
                    {visible !== undefined && onVisibilityChange && (
                        <label className="chat-panel-switch">
                            <input
                                type="checkbox"
                                checked={visible}
                                onChange={event => onVisibilityChange(event.target.checked)}
                            />
                            <span className="chat-panel-switch__slider" />
                            <span>{visible ? "Visible" : "Oculto"}</span>
                        </label>
                    )}

                    {headerAction}
                </div>
            </div>

            <div className="chat-panel-field__content">{children}</div>
        </section>
    );
}

export function ChatFontOptions({
    fontId,
    fontFamily,
    fontSize,
    fontWeight,
    textWidth,
    onFontChange,
    onFontSizeChange,
    onFontWeightChange,
    onTextWidthChange
}: Readonly<FontProps>) {
    return (
        <div className="chat-panel-field__options">
            <div className="chat-panel-field__option chat-panel-field__option--font">
                <span>Tipografía</span>

                <FontSelector
                    fontId={fontId}
                    fontFamily={fontFamily}
                    onChange={onFontChange}
                />
            </div>

            <label className="chat-panel-field__option chat-panel-field__option--size">
                <span>Tamaño</span>

                <div className="chat-panel-number">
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

            <label className="chat-panel-field__option chat-panel-field__option--weight">
                <span>Peso</span>

                <div className="chat-panel-number">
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

            {onTextWidthChange && textWidth !== undefined && (
                <label className="chat-panel-field__option chat-panel-field__option--text-width">
                    <span>Text width</span>

                    <div className="chat-panel-number">
                        <input
                            type="number"
                            min={50}
                            max={200}
                            step={1}
                            value={textWidth}
                            onChange={event => onTextWidthChange(Number(event.target.value))}
                        />

                        <span>%</span>
                    </div>
                </label>
            )}
        </div>
    );
}

export function ChatColorOption({ color, onChange }: Readonly<ColorProps>) {
    return (
        <label className="chat-panel-field__option chat-panel-field__option--color">
            <span>Color</span>

            <div className="chat-panel-color">
                <input
                    type="color"
                    value={color.toUpperCase()}
                    onChange={event => onChange(event.target.value.toUpperCase())}
                />

                <code>{color}</code>
            </div>
        </label>
    );
}

export function ChatNumberOption({ label, value, min = 0, max = 200, step = 1, unit = "px", onChange }: Readonly<NumberProps>) {
    return (
        <label className="chat-panel-field__option">
            <span>{label}</span>

            <div className="chat-panel-number">
                <input
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={event => onChange(Number(event.target.value))}
                />

                {unit && <span>{unit}</span>}
            </div>
        </label>
    );
}
