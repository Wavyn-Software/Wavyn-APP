// src/components/SocialMedia/SocialMediaField.tsx

"use client";

import type { ReactNode } from "react";

import FontSelector, { isSystemFont, SYSTEM_FONT_WEIGHTS } from "@/components/Fonts/FontSelector";

import SettingSelect from "@/components/Settings/SettingSelect";

import NumberInput from "@/components/Panel/NumberInput";
import useFonts from "@/hooks/useFonts";

import AlignmentBottons from "@/components/Panel/AlignmentBottons";
import ResetButton from "@/components/Panel/ResetButton";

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
    className?: string;
}

interface FontProps {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    textWidth?: number;
    textColor?: string;
    alignment: "left" | "center" | "right";
    onFontChange: (fontId: string, fontFamily: string, fontWeights: number[]) => void;
    onFontSizeChange: (value: number) => void;
    onFontWeightChange: (value: number) => void;
    onTextWidthChange?: (value: number) => void;
    onTextColorChange?: (value: string) => void;
    onAlignmentChange: (value: "left" | "center" | "right") => void;
}

interface ColorProps {
    color: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    defaultColor?: string;
    resetValue?: unknown;
    defaultResetValue?: unknown;
    onReset?: () => void;
}

interface NumberProps {
    label: string;
    value: number;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    onChange: (value: number) => void;
    defaultValue?: number;
    onReset?: () => void;
}

export default function SocialMediaField({
    title,
    children,
    visible,
    onVisibilityChange,
    headerAction,
    className
}: Readonly<Props>) {
    return (
        <section
            className={`${className || ""} socialmedia-panel-field ${visible === false ? "socialmedia-panel-field--hidden" : ""}`}
        >
            <div className="socialmedia-panel-field__header">
                <h2>{title}</h2>

                <div className="socialmedia-panel-field__header-actions">
                    {visible !== undefined && onVisibilityChange && (
                        <label className="socialmedia-panel-switch">
                            <input
                                type="checkbox"
                                checked={visible}
                                onChange={event => onVisibilityChange(event.target.checked)}
                            />
                            <span className="socialmedia-panel-switch__slider" />
                            <span>{visible ? "Visible" : "Oculto"}</span>
                        </label>
                    )}

                    {headerAction}
                </div>
            </div>

            <div className="socialmedia-panel-field__content">{children}</div>
        </section>
    );
}

export function SocialMediaFontOptions({
    fontId,
    fontFamily,
    fontSize,
    fontWeight,
    textWidth,
    textColor,
    alignment,
    onFontChange,
    onFontSizeChange,
    onFontWeightChange,
    onTextWidthChange,
    onTextColorChange,
    onAlignmentChange
}: Readonly<FontProps>) {
    const { fonts } = useFonts();

    const fontWeights = isSystemFont(fontId) ? SYSTEM_FONT_WEIGHTS : (fonts.find(font => font.id === fontId)?.weights ?? [400]);

    return (
        <div className="socialmedia-panel-field__options">
            <div className="socialmedia-panel-field__option socialmedia-panel-field__option--font">
                <span>Tipografía</span>

                <FontSelector
                    fontId={fontId}
                    fontFamily={fontFamily}
                    onChange={onFontChange}
                />
            </div>

            <label className="socialmedia-panel-field__option socialmedia-panel-field__option--size">
                <span>Tamaño</span>

                <div className="socialmedia-panel-number">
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

            <label className="socialmedia-panel-field__option socialmedia-panel-field__option--weight">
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

            <label className="socialmedia-panel-field__option socialmedia-panel-field__option--color">
                <span>Color</span>

                <div className="socialmedia-panel-color">
                    <input
                        type="color"
                        value={textColor?.toUpperCase()}
                        onChange={event => onTextColorChange?.(event.target.value.toUpperCase())}
                    />

                    <input
                        className="socialmedia-panel-color__input"
                        type="text"
                        value={textColor?.toUpperCase()}
                        onChange={event => onTextColorChange?.(event.target.value.toUpperCase())}
                    />
                </div>
            </label>

            <label className="socialmedia-panel-field__option socialmedia-panel-field__option--alignment">
                <span>Alineación</span>

                <div className="socialmedia-panel-alignment">
                    <AlignmentBottons
                        value={alignment}
                        onChange={onAlignmentChange}
                        isTextAlign
                    />
                </div>
            </label>
        </div>
    );
}

export function SocialMediaColorOption({
    color,
    onChange,
    disabled = false,
    defaultColor,
    resetValue,
    defaultResetValue,
    onReset
}: Readonly<ColorProps>) {
    return (
        <label className="socialmedia-panel-field__option socialmedia-panel-field__option--color">
            <span>Color</span>

            <div className="socialmedia-panel-control-with-reset">
                <div className={`socialmedia-panel-color ${disabled ? "socialmedia-panel-color--disabled" : ""}`}>
                    <input
                        type="color"
                        value={color?.toUpperCase()}
                        disabled={disabled}
                        onChange={event => onChange?.(event.target.value.toUpperCase())}
                    />

                    <input
                        className="socialmedia-panel-color__input"
                        type="text"
                        value={color?.toUpperCase()}
                        disabled={disabled}
                        onChange={event => onChange?.(event.target.value.toUpperCase())}
                    />
                </div>
                {onReset && (
                    <ResetButton
                        value={resetValue ?? color}
                        defaultValue={defaultResetValue ?? defaultColor ?? color}
                        onReset={onReset}
                    />
                )}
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
    onChange,
    defaultValue,
    onReset
}: Readonly<NumberProps>) {
    return (
        <label className="socialmedia-panel-field__option">
            <span>{label}</span>

            <div className="socialmedia-panel-control-with-reset">
                <div className="socialmedia-panel-number">
                    <NumberInput
                        min={min}
                        max={max}
                        step={step}
                        value={value}
                        onChange={event => onChange(Number(event.target.value))}
                    />

                    {unit && <span>{unit}</span>}
                </div>
                {onReset && (
                    <ResetButton
                        value={value}
                        defaultValue={defaultValue ?? value}
                        onReset={onReset}
                    />
                )}
            </div>
        </label>
    );
}
