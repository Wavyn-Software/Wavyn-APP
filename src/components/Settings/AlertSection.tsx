// src/components/Settings/AlertSection.tsx
"use client";

import SettingField from "./SettingField";

import { SettingsSection } from "@/shared/settings/SettingsSection";

interface Props {
    section: SettingsSection;

    settings: Record<string, string>;

    onChange(key: string, value: string): void;
}

export default function AlertSection({ section, settings, onChange }: Readonly<Props>) {
    return (
        <section className="alert-settings-section">
            <div className="alert-settings-section-header">
                <span className="alert-settings-section-icon">{section.icon}</span>

                <h3>{section.title}</h3>
            </div>

            <div className="alert-settings-section-fields">
                {section.fields.map(field => {
                    const settingKey = `${section.id}.${field.key}`;

                    return (
                        <SettingField
                            key={settingKey}
                            label={field.label}
                            description={field.description}
                            placeholder={field.placeholder}
                            type={field.type}
                            disabled={field.disabled}
                            value={settings[settingKey] ?? ""}
                            onChange={value => onChange(settingKey, value)}
                        />
                    );
                })}
            </div>
        </section>
    );
}
