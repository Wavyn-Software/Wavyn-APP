// src/components/Alerts/Settings/SettingField.tsx
import AssetSelector from "@/components/Assets/AssetSelector";

import { PanelField, Switch } from "@wavyn/core/components/Panel/Fields";
import NumberInput from "@wavyn/core/components/ui/NumberInput";
import AssetType from "@/shared/models/AssetType";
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
    onChange
}: Readonly<SettingFieldProps>) {
    function renderField() {
        switch (type) {
            case "textarea":
                return (
                    <textarea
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
            footer={extra && <div className="setting-field-extra">{extra}</div>}
        >
            {renderField()}
        </PanelField>
    );
}
