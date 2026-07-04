"use client";

import SettingField from "./SettingField";
import { SettingsSection } from "@/shared/settings/SettingsSection";

interface Props {
    section: SettingsSection;

    settings: Record<string, string>;

    onChange(
        key: string,

        value: string
    ): void;
}

export default function AlertSection({ section, settings, onChange }: Readonly<Props>) {
    return (
        <section>
            <h2>
                {section.icon} {section.title}
            </h2>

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
        </section>
    );
}
