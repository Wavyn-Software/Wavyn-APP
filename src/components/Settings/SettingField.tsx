"use client";

import AssetSelector from "../Assets/AssetSelector";
import AssetType from "@/shared/models/AssetType";
import { SettingFieldDefinition } from "@/shared/settings/SettingFieldDefinition";

export interface SettingFieldProps extends SettingFieldDefinition {
    value: string;

    onChange(value: string): void;
}

export default function SettingField({
    label,
    description,
    type,
    value,
    placeholder,
    disabled,
    onChange
}: Readonly<SettingFieldProps>) {
    function renderField() {
        switch (type) {
            case "textarea":
                return (
                    <textarea
                        value={value}
                        placeholder={placeholder}
                        disabled={disabled}
                        onChange={e => onChange(e.target.value)}
                    />
                );

            case "number":
                return (
                    <input
                        type="number"
                        value={value}
                        placeholder={placeholder}
                        disabled={disabled}
                        onChange={e => onChange(e.target.value)}
                    />
                );

            case "boolean":
                return (
                    <input
                        type="checkbox"
                        checked={value === "true"}
                        disabled={disabled}
                        onChange={e => onChange(String(e.target.checked))}
                    />
                );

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
                        type="text"
                        value={value}
                        placeholder={placeholder}
                        disabled={disabled}
                        onChange={e => onChange(e.target.value)}
                    />
                );
        }
    }

    return (
        <div className="setting-field">
            <label>{label}</label>

            {description && <small>{description}</small>}

            {renderField()}
        </div>
    );
}
