// src/components/Settings/AlertSection.tsx

"use client";

import { Fragment } from "react";

import SettingField from "./SettingField";
import VariablesList from "./VariablesList";

import type { AlertVariable } from "@/shared/alerts/AlertVariable";
import type { SettingsSection } from "@/shared/settings/SettingsSection";

interface Props {
    section: SettingsSection;

    variables: AlertVariable[];

    settings: Record<string, string>;

    onChange(key: string, value: string): void;
}

export default function AlertSection({ section, variables, settings, onChange }: Readonly<Props>) {
    /*
     * "enabled" siempre se muestra primero.
     *
     * El resto mantiene el orden definido en AlertRegistry.
     */
    const fields = [
        ...section.fields.filter(field => field.key === "enabled"),

        ...section.fields.filter(field => field.key !== "enabled")
    ];

    return (
        <section className="alert-settings-section">
            <div className="alert-settings-section-header">
                <span className="alert-settings-section-icon">{section.icon}</span>

                <h3>{section.title}</h3>
            </div>

            <div className="alert-settings-section-fields">
                {fields.map(field => {
                    const settingKey = `${section.id}.${field.key}`;

                    return (
                        <Fragment key={settingKey}>
                            {field.key === "message" && variables.length > 0 && <VariablesList variables={variables} />}

                            <SettingField
                                label={field.label}
                                description={field.description}
                                placeholder={field.placeholder}
                                type={field.type}
                                disabled={field.disabled}
                                value={settings[settingKey] ?? ""}
                                onChange={value => onChange(settingKey, value)}
                            />
                        </Fragment>
                    );
                })}
            </div>
        </section>
    );
}
