// src/components/Settings/AlertSection.tsx

"use client";

import { Fragment } from "react";

import SettingField from "@/components/Settings/SettingField";

import VariablesList from "@/components/Settings/VariablesList";

import type { AlertVariable } from "@/shared/alerts/AlertVariable";

import type { SettingsSection } from "@/shared/settings/SettingsSection";

import type { SettingVariantFieldProps } from "@/shared/settings/SettingVariantFieldProps";

interface Props {
    section: SettingsSection;

    variables: AlertVariable[];

    settings: Record<string, string | undefined>;

    onChange(key: string, value: string): void;

    variantField?: SettingVariantFieldProps;

    settingsPrefix?: string;
}

export default function AlertSection({ section, variables, settings, onChange, variantField, settingsPrefix }: Readonly<Props>) {
    const fields = [
        ...section.fields.filter(field => field.key === "enabled"),

        ...section.fields.filter(field => field.key === "variants"),

        ...section.fields.filter(field => field.key !== "enabled" && field.key !== "variants")
    ];

    return (
        <section className="alert-settings-section">
            <div className="alert-settings-section-fields">
                {fields.map(field => {
                    const settingKey = `${settingsPrefix ? `${settingsPrefix}.` : ""}${section.id}.${field.key}`;
                    const defaultValue =
                        field.key === "enabled"
                            ? "true"
                            : field.key === "tts.enabled"
                              ? "false"
                              : field.type === "variants"
                                ? undefined
                                : field.type === "image" || field.type === "audio" || field.type === "video"
                                  ? ""
                                  : field.placeholder;

                    return (
                        <Fragment key={settingKey}>
                            <SettingField
                                label={field.label}
                                description={field.description}
                                placeholder={field.placeholder}
                                type={field.type}
                                disabled={field.disabled}
                                options={field.options}
                                value={settings[settingKey] ?? ""}
                                defaultValue={defaultValue}
                                variantField={field.type === "variants" && variantField ? variantField : undefined}
                                onChange={value => onChange(settingKey, value)}
                            />

                            {field.key === "message" && variables.length > 0 && <VariablesList variables={variables} />}
                        </Fragment>
                    );
                })}
            </div>
        </section>
    );
}
