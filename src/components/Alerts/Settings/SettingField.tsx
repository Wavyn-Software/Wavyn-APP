// src/components/Alerts/Settings/SettingField.tsx
import { useRef } from "react";

import { t } from "@wavyn/core/i18n";

import AssetSelector from "@/components/Assets/AssetSelector";

import VariableChips from "@wavyn/core/components/Panel/VariableChips";
import { PanelField, Switch } from "@wavyn/core/components/Panel/Fields";
import NumberInput from "@wavyn/core/components/ui/NumberInput";
import AssetType from "@/shared/models/AssetType";
import { hasQuantity } from "@/lib/alertText";
import type { AlertVariable } from "@/shared/alerts/AlertVariable";
import type { SettingFieldDefinition } from "@/shared/settings/SettingFieldDefinition";
import Select from "@wavyn/core/components/ui/Select";
import SettingVariantField from "@/components/Alerts/Settings/SettingVariantField";

export interface SettingFieldProps extends SettingFieldDefinition {
    value: string;

    defaultValue?: string;

    onChange(value: string): void;

    variantField?: React.ComponentProps<typeof SettingVariantField>;

    /** Más controles del mismo campo, debajo del principal (p. ej. el volumen dentro de "Sonido"). */
    extra?: React.ReactNode;

    /** Las variables que se pueden escribir en el texto: salen debajo, y al pulsar una se añade. */
    variables?: readonly AlertVariable[];
}

export default function SettingField({
    label,
    description,
    type,
    value,
    defaultValue,
    placeholder,
    disabled,
    options,
    min,
    max,
    step,
    variantField,
    extra,
    variables = [],
    onChange
}: Readonly<SettingFieldProps>) {
    const textRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

    function renderField() {
        switch (type) {
            case "textarea":
                return (
                    <textarea
                        ref={element => void (textRef.current = element)}
                        className="panel-input panel-textarea"
                        value={value}
                        placeholder={placeholder}
                        disabled={disabled}
                        onChange={event => onChange(event.target.value)}
                    />
                );

            case "number":
                return (
                    <div className={`panel-input panel-number ${disabled ? "panel-input--disabled" : ""}`}>
                        <NumberInput
                            value={value}
                            placeholder={placeholder}
                            disabled={disabled}
                            min={min}
                            max={max}
                            step={step}
                            onChange={event => onChange(event.target.value)}
                        />
                    </div>
                );

            case "boolean":
                return (
                    <Switch
                        checked={value !== "false"}
                        disabled={disabled}
                        onChange={checked => onChange(String(checked))}
                    />
                );

            case "select":
                return (
                    <Select
                        value={value}
                        disabled={disabled}
                        options={options ?? []}
                        onChange={onChange}
                    />
                );

            case "variants":
                return variantField ? <SettingVariantField {...variantField} /> : null;

            case "image":
                return (
                    <AssetSelector
                        type={AssetType.Image}
                        value={value}
                        onChange={onChange}
                    />
                );

            case "audio":
                return (
                    <AssetSelector
                        type={AssetType.Audio}
                        value={value}
                        onChange={onChange}
                    />
                );

            case "video":
                return (
                    <AssetSelector
                        type={AssetType.Video}
                        value={value}
                        onChange={onChange}
                    />
                );

            default:
                return (
                    <input
                        ref={element => void (textRef.current = element)}
                        className="panel-input panel-text"
                        type="text"
                        value={value}
                        placeholder={placeholder}
                        disabled={disabled}
                        onChange={event => onChange(event.target.value)}
                    />
                );
        }
    }

    return (
        <PanelField
            label={label}
            description={description}
            className={`setting-field setting-field--${type}`}
            reset={defaultValue === undefined ? undefined : { value, defaultValue, onReset: () => onChange(defaultValue) }}
            footer={
                (variables.length > 0 || extra) && (
                    <>
                        {variables.length > 0 && (
                            <VariableChips
                                variables={variables.map(variable => `{${variable.name}}`)}
                                describe={chip => variables.find(variable => `{${variable.name}}` === chip)?.description ?? ""}
                                inputRef={textRef}
                                onChange={onChange}
                            />
                        )}

                        {hasQuantity(variables) && (
                            <small className="panel-field__description setting-field-plural">
                                {t("app.alertSettingsPanel.pluralFormat")}
                            </small>
                        )}

                        {extra && <div className="setting-field-extra">{extra}</div>}
                    </>
                )
            }
        >
            {renderField()}
        </PanelField>
    );
}
