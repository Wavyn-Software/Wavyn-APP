// src/components/Event/EventField.tsx

"use client";

import type { ReactNode } from "react";

import FontSelector, { isSystemFont, SYSTEM_FONT_WEIGHTS } from "@/components/Fonts/FontSelector";
import AlignmentBottons from "@/components/Panel/AlignmentBottons";

import NumberInput from "@/components/Panel/NumberInput";
import ResetButton from "@/components/Panel/ResetButton";
import SettingSelect from "@/components/Settings/SettingSelect";
import useFonts from "@/hooks/useFonts";
import type { AlignmentBottons as AlignmentBottonsType, EventTextStyle } from "@/shared/models/EventOverlaySettings";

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

    visible: boolean;

    fontId: string;

    fontFamily: string;

    fontSize: number;

    fontWeight: number;

    color: string;

    defaultValue: EventTextStyle;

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
    defaultValue,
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

    const { fonts } = useFonts();

    const resetValue = disbaleAlign
        ? { visible, fontId, fontFamily, fontSize, fontWeight, color }
        : { visible, fontId, fontFamily, fontSize, fontWeight, color, align };

    const resetDefaultValue = disbaleAlign
        ? {
              visible: defaultValue.visible,
              fontId: defaultValue.fontId,
              fontFamily: defaultValue.fontFamily,
              fontSize: defaultValue.fontSize,
              fontWeight: defaultValue.fontWeight,
              color: defaultValue.color
          }
        : defaultValue;

    function resetStyle() {
        onVisibilityChange(defaultValue.visible);
        onFontChange(defaultValue.fontId, defaultValue.fontFamily);
        onFontSizeChange(defaultValue.fontSize);
        onFontWeightChange(defaultValue.fontWeight);
        onColorChange(defaultValue.color);
        if (!disbaleAlign) onAlignChange?.(defaultValue.align);
    }

    const fontWeights = isSystemFont(fontId) ? SYSTEM_FONT_WEIGHTS : (fonts.find(font => font.id === fontId)?.weights ?? [400]);

    return (
        <section className={`event-panel-field ${!visible ? "event-panel-field--hidden" : ""}`}>
            <div className="event-panel-field__header">
                <h2>{title}</h2>

                <div className="event-panel-field__header-actions">
                    <label className="event-panel-switch">
                        <input
                            type="checkbox"
                            checked={visible}
                            onChange={event => onVisibilityChange(event.target.checked)}
                        />

                        <span className="event-panel-switch__slider" />

                        <span>{visible ? "Visible" : "Oculto"}</span>
                    </label>
                    <ResetButton
                        value={resetValue}
                        defaultValue={resetDefaultValue}
                        onReset={resetStyle}
                    />
                </div>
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

                    <label className="event-panel-field__option event-panel-field__option--weight">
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
