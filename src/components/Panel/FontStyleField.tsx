// src/components/Panel/FontStyleField.tsx

import type { ReactNode } from "react";

import { t } from "@wavyn/core/i18n";
import FontSelector, { isSystemFont, SYSTEM_FONT_WEIGHTS } from "@/components/Panel/FontSelector";
import AlignmentButtons from "@wavyn/core/components/Panel/AlignmentButtons";
import { ColorInput, PanelField, UnitNumberInput, VisibilitySwitch } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import ResetButton from "@wavyn/core/components/Panel/ResetButton";
import Select from "@wavyn/core/components/ui/Select";

import { getBundledFont, getFontSpacing } from "@/lib/bundledFonts";
import { getWeightIcon } from "@/lib/selectIcons";
import useFonts from "@/hooks/useFonts";

import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";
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

export interface FontStyle {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color?: string;
    fontColor?: string;
    align?: HorizontalAlignment;
    visible?: boolean;
    /** En % del tamaño. Solo se puede cambiar en los textos que la tienen. */
    letterSpacing?: number;
}

interface Props<T extends FontStyle> {
    title: string;
    description?: string;
    value: T;
    defaultValue: T;
    onChange: (values: Partial<T>) => void;
    /** Propiedad del color del texto que se edita en este campo. */
    colorKey?: "color" | "fontColor";
    /** Muestra la alineación del texto. */
    showAlign?: boolean;
    /** Muestra el interruptor de visibilidad en la cabecera. */
    showVisibility?: boolean;
    /** Contenido adicional (p. ej. el texto a mostrar) encima de las opciones. */
    /** Como en `PanelSection`. */
    tutorial?: string;
    /** Botones de la cabecera, antes del de restablecer. */
    actions?: ReactNode;
    children?: ReactNode;
}

function pick<T extends object>(source: T, keys: (keyof T)[]) {
    return Object.fromEntries(keys.map(key => [key, source[key]])) as Partial<T>;
}

/**
 * Sección completa para configurar la tipografía de un texto:
 * fuente, tamaño, peso y, opcionalmente, color, alineación y visibilidad.
 *
 * El botón de restablecer solo afecta a las propiedades que se muestran.
 */
export default function FontStyleField<T extends FontStyle>({
    title,
    description,
    value,
    defaultValue,
    onChange,
    colorKey,
    showAlign = false,
    showVisibility = false,
    tutorial,
    actions,
    children
}: Readonly<Props<T>>) {
    const { fonts } = useFonts();

    const fontWeights = isSystemFont(value.fontId)
        ? SYSTEM_FONT_WEIGHTS
        : ((getBundledFont(value.fontId) ?? fonts.find(font => font.id === value.fontId))?.weights ?? [400]);

    const editedKeys: (keyof T)[] = ["fontId", "fontFamily", "fontSize", "fontWeight"];

    if (colorKey) editedKeys.push(colorKey);
    if (showAlign) editedKeys.push("align");
    if (value.letterSpacing !== undefined) editedKeys.push("letterSpacing");
    if (showVisibility) editedKeys.push("visible");

    const visible = value.visible ?? true;
    const color = colorKey ? (value[colorKey] ?? "#FFFFFF") : null;

    function changeFont(fontId: string, fontFamily: string, weights: number[]) {
        const fontWeight = weights.includes(value.fontWeight) ? value.fontWeight : (weights[0] ?? 400);

        // La de la fuente nueva, salvo que se haya cambiado a mano
        const spacing = value.letterSpacing === getFontSpacing(value.fontId) && { letterSpacing: getFontSpacing(fontId) };

        onChange({ fontId, fontFamily, fontWeight, ...spacing } as Partial<T>);
    }

    return (
        <PanelSection
            title={title}
            tutorial={tutorial}
            description={description}
            muted={showVisibility && !visible}
            actions={
                <>
                    {actions}

                    {showVisibility && (
                        <VisibilitySwitch
                            visible={visible}
                            onChange={next => onChange({ visible: next } as Partial<T>)}
                        />
                    )}

                    <ResetButton
                        value={pick(value, editedKeys)}
                        defaultValue={pick(defaultValue, editedKeys)}
                        onReset={() => onChange(pick(defaultValue, editedKeys))}
                    />
                </>
            }
        >
            {children && <div className="panel-font__value">{children}</div>}

            <div className="panel-font">
                <PanelField
                    label={t("app.multiChatTextSection.font")}
                    className="panel-font__family"
                >
                    <FontSelector
                        fontId={value.fontId}
                        fontFamily={value.fontFamily}
                        onChange={changeFont}
                    />
                </PanelField>

                <PanelField
                    label={t("app.multiChatTextSection.size")}
                    className="panel-field--number"
                >
                    <UnitNumberInput
                        value={value.fontSize}
                        min={8}
                        max={200}
                        unit="px"
                        onChange={fontSize => onChange({ fontSize } as Partial<T>)}
                    />
                </PanelField>

                <PanelField
                    label={t("app.fontStyleField.weight")}
                    className="panel-field--select"
                >
                    <Select
                        value={String(value.fontWeight)}
                        options={fontWeights.map(weight => ({
                            value: String(weight),
                            label: `${weight} — ${WEIGHT_NAMES[weight] ?? t("app.fontStyleField.weight2", { weight })}`,
                            icon: getWeightIcon(weight)
                        }))}
                        onChange={fontWeight => onChange({ fontWeight: Number(fontWeight) } as Partial<T>)}
                    />
                </PanelField>

                {value.letterSpacing !== undefined && (
                    <PanelField
                        label={t("app.fontStyleField.letterSpacing")}
                        className="panel-field--number"
                    >
                        <UnitNumberInput
                            value={value.letterSpacing}
                            min={-30}
                            max={100}
                            unit="%"
                            onChange={letterSpacing => onChange({ letterSpacing } as Partial<T>)}
                        />
                    </PanelField>
                )}

                {colorKey && color !== null && (
                    <PanelField
                        label="Color"
                        className="panel-field--color"
                    >
                        <ColorInput
                            value={color}
                            onChange={next => onChange({ [colorKey]: next } as Partial<T>)}
                        />
                    </PanelField>
                )}

                {showAlign && value.align && (
                    <PanelField
                        label={t("fields.alignment")}
                        className="panel-field--align"
                    >
                        <AlignmentButtons
                            isTextAlign
                            value={value.align}
                            onChange={align => onChange({ align } as Partial<T>)}
                        />
                    </PanelField>
                )}
            </div>
        </PanelSection>
    );
}
