// src/components/Settings/SettingField.tsx
"use client";

export interface SettingFieldProps {
    label: string;

    description?: string;

    type: "text" | "textarea" | "number" | "boolean" | "file";

    value: string;

    placeholder?: string;

    disabled?: boolean;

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
    return (
        <div>
            <label>{label}</label>

            {description && <p>{description}</p>}

            {type === "textarea" ? (
                <textarea
                    value={value}
                    placeholder={placeholder}
                    disabled={disabled}
                    onChange={e => onChange(e.target.value)}
                />
            ) : (
                <input
                    type={type === "number" ? "number" : "text"}
                    value={value}
                    placeholder={placeholder}
                    disabled={disabled}
                    onChange={e => onChange(e.target.value)}
                />
            )}
        </div>
    );
}
