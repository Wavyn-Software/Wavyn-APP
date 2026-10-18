// src/components/Settings/SettingField.tsx
"use client";

import AssetSelector from "@/components/Assets/AssetSelector";

import NumberInput from "@/components/Panel/NumberInput";
import AssetType from "@/shared/models/AssetType";
import type { SettingFieldDefinition } from "@/shared/settings/SettingFieldDefinition";
import SettingSelect from "./SettingSelect";
import SettingVariantField from "./SettingVariantField";
import ResetButton from "@/components/Panel/ResetButton";

export interface SettingFieldProps extends SettingFieldDefinition {
    value: string;

    defaultValue?: string;

    onChange(value: string): void;

    variantField?: React.ComponentProps<typeof SettingVariantField>;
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
    onChange
}: Readonly<SettingFieldProps>) {
    function renderField() {
        switch (type) {
            case "textarea":
                return (
                    <textarea
                        className="setting-field-control setting-field-textarea"
                        value={value}
                        placeholder={placeholder}
                        disabled={disabled}
                        onChange={event => onChange(event.target.value)}
                    />
                );

            case "number":
                return (
                    <NumberInput
                        className="setting-field-control"
                        value={value}
                        placeholder={placeholder}
                        disabled={disabled}
                        min={min}
                        max={max}
                        step={step}
                        onChange={event => onChange(event.target.value)}
                    />
                );

            case "boolean":
                return (
                    <label className="setting-field-switch">
                        <input
                            type="checkbox"
                            checked={value !== "false"}
                            disabled={disabled}
                            onChange={event => onChange(String(event.target.checked))}
                        />

                        <span className="setting-field-switch-slider" />
                    </label>
                );

            case "select":
                return (
                    <SettingSelect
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
                        className="setting-field-control"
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
        <div className="setting-field">
            <div className="setting-field-header">
                <label className="setting-field-label">{label}</label>

                {description && <small className="setting-field-description">{description}</small>}
            </div>

            <div className={`setting-field-control-with-reset setting-field-control-with-reset--${type}`}>
                {renderField()}
                {defaultValue !== undefined && (
                    <ResetButton
                        value={value}
                        defaultValue={defaultValue}
                        onReset={() => onChange(defaultValue)}
                    />
                )}
            </div>
        </div>
    );
}
