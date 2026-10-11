// src/components/SocialMedia/SocialMediaField.tsx

"use client";

import type { ReactNode } from "react";

import FontSelector from "@/components/Fonts/FontSelector";

import SettingSelect from "@/components/Settings/SettingSelect";

import NumberInput from "@/components/Panel/NumberInput";
import useFonts from "@/hooks/useFonts";

const WEIGHT_NAMES: Record<number, string> = {
    100: "Thin",
    200: "Extra Light",
    300: "Light",
    400: "Regular",
    500: "Medium",
    600: "Semi Bold",
    700: "Bold",
    800: "Extra Bold",
    900: "Black"
};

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
    onFontChange: (fontId: string, fontFamily: string, fontWeights: number[]) => void;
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

export default function SocialMediaField({ title, children, visible, onVisibilityChange, headerAction }: Readonly<Props>) {
    return (
        <section className={`social-media-field ${visible === false ? "social-media-field--hidden" : ""}`}>
            <div className="social-media-field__header">
                <h2>{title}</h2>

                <div className="social-media-field__header-actions">
                    {visible !== undefined && onVisibilityChange && (
                        <label className="social-media-switch">
                            <input
                                type="checkbox"
                                checked={visible}
                                onChange={event => onVisibilityChange(event.target.checked)}
                            />
                            <span className="social-media-switch__slider" />
                            <span>{visible ? "Visible" : "Oculto"}</span>
                        </label>
                    )}

                    {headerAction}
                </div>
            </div>

            <div className="social-media-field__content">{children}</div>
        </section>
    );
}

export function SocialMediaFontOptions({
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
    const { fonts } = useFonts();

    const SYSTEM_FONT_WEIGHTS = [400, 600, 800];

    const fontWeights = fontId ? (fonts.find(font => font.id === fontId)?.weights ?? [400]) : SYSTEM_FONT_WEIGHTS;

    return (
        <div className="social-media-field__options">
            <div className="social-media-field__option social-media-field__option--font">
                <span>Tipografía</span>

                <FontSelector
                    fontId={fontId}
                    fontFamily={fontFamily}
                    onChange={onFontChange}
                />
            </div>

            <label className="social-media-field__option social-media-field__option--size">
                <span>Tamaño</span>

                <div className="social-media-number">
                    <NumberInput
                        min={8}
                        max={200}
                        step={1}
                        value={fontSize}
                        onChange={event => onFontSizeChange(Number(event.target.value))}
                    />

                    <span>px</span>
                </div>
            </label>

            <label className="social-media-field__option social-media-field__option--weight">
                <span>Peso</span>

                <SettingSelect
                    value={String(fontWeight)}
                    options={fontWeights.map(weight => ({
                        value: String(weight),
                        label: `${weight} — ${WEIGHT_NAMES[weight] ?? `Peso ${weight}`}`
                    }))}
                    onChange={value => onFontWeightChange(Number(value))}
                />
            </label>

            {onTextWidthChange && textWidth !== undefined && (
                <label className="social-media-field__option social-media-field__option--text-width">
                    <span>Text width</span>

                    <div className="social-media-number">
                        <NumberInput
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

export function SocialMediaColorOption({ color, onChange }: Readonly<ColorProps>) {
    return (
        <label className="social-media-field__option social-media-field__option--color">
            <span>Color</span>

            <div className="social-media-color">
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

export function SocialMediaNumberOption({
    label,
    value,
    min = 0,
    max = 200,
    step = 1,
    unit = "px",
    onChange
}: Readonly<NumberProps>) {
    return (
        <label className="social-media-field__option">
            <span>{label}</span>

            <div className="social-media-number">
                <NumberInput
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
