// src/Components/Settings/SettingSelect.tsx

"use client";

interface SettingSelectOption {
    value: string;

    label: string;
}

interface SettingSelectProps {
    value: string;

    options: SettingSelectOption[];

    disabled?: boolean;

    onChange(value: string): void;
}

export default function SettingSelect({ value, options, disabled, onChange }: Readonly<SettingSelectProps>) {
    return (
        <select
            className="form-select"
            value={value}
            disabled={disabled}
            onChange={event => onChange(event.target.value)}
        >
            {options.map(option => (
                <option
                    key={option.value}
                    value={option.value}
                >
                    {option.label}
                </option>
            ))}
        </select>
    );
}
